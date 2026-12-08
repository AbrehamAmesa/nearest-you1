import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:provider/provider.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../widgets/loading_helpers.dart';
import '../widgets/payment_details_sheet.dart';
import '../widgets/payment_gateway_sheet.dart';
import 'auth_sheet.dart';

class DeliveryScreen extends StatefulWidget {
  final int initialTab;
  final String? initialTrackingCode;

  const DeliveryScreen({
    super.key,
    this.initialTab = 0,
    this.initialTrackingCode,
  });

  static Future<void> show(
    BuildContext context, {
    int initialTab = 0,
    String? trackingCode,
  }) {
    return Navigator.of(context).push(
      MaterialPageRoute(
        builder: (ctx) => Scaffold(
          appBar: AppBar(title: Text(ctx.read<AppState>().t('delivery_title'))),
          body: DeliveryScreen(
            initialTab: initialTab,
            initialTrackingCode: trackingCode,
          ),
        ),
      ),
    );
  }

  @override
  State<DeliveryScreen> createState() => _DeliveryScreenState();
}

class _DeliveryScreenState extends State<DeliveryScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;

  // Request tab
  String _requestType = 'DELIVERY';
  String _deliveryMode = 'STANDARD';
  String _vehicleType = 'MOTORCYCLE';
  String _urgency = 'STANDARD';
  String _paymentMethod = 'CHAPA';
  double _pickupLat = 9.0192;
  double _pickupLng = 38.7525;
  double _destLat = 9.0054;
  double _destLng = 38.7890;
  String _pickupLabel = 'Meskel Square, Addis Ababa';
  String _destLabel = 'Bole Medhanialem, Addis Ababa';
  bool _pinTargetIsPickup = true;
  double _distanceKm = 4.6;
  List<LatLng> _routePoints = [];
  bool _calculatingRoute = false;
  bool _submittingRequest = false;
  GroupDeliveryQuote? _groupQuote;
  bool _quotingGroup = false;
  Timer? _quoteTimer;

  final _pickupSearchCtrl = TextEditingController();
  final _destSearchCtrl = TextEditingController();
  final _detailsCtrl = TextEditingController();
  final _receiverNameCtrl = TextEditingController();
  final _receiverPhoneCtrl = TextEditingController();
  final _declaredValueCtrl = TextEditingController(text: '1000');

  List<OsmPlaceResult> _searchResults = [];
  List<KnownLocationRecord> _knownLocations = [];
  bool _searchingPickup = true;
  bool _searchingPlaces = false;

  // Track Live tab
  final _trackCodeCtrl = TextEditingController();
  final _trackPhoneCtrl = TextEditingController();
  DeliveryRecord? _trackedDelivery;
  bool _trackingLoading = false;
  bool _submittingConflict = false;
  String? _trackError;

  // Partner Queue tab
  List<DeliveryRecord> _partnerDeliveries = [];
  List<DeliveryGroupRecord> _partnerGroups = [];
  bool _partnerLoading = false;
  int? _transitioningDeliveryId;
  int? _claimingGroupId;
  String? _transitioningGroupKey;
  final Set<int> _expandedGroupMaps = {};
  String? _partnerError;

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(
      length: 3,
      vsync: this,
      initialIndex: widget.initialTab.clamp(0, 2),
    );
    _tabCtrl.addListener(() {
      if (!_tabCtrl.indexIsChanging && _tabCtrl.index == 2) {
        _loadPartnerQueue();
      }
    });
    _recalculateRoute();
    _loadKnownLocations();
    if (widget.initialTrackingCode != null &&
        widget.initialTrackingCode!.trim().isNotEmpty) {
      _trackCodeCtrl.text = widget.initialTrackingCode!.trim();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _trackNow(widget.initialTrackingCode!.trim());
      });
    } else if (widget.initialTab == 2) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _loadPartnerQueue();
      });
    }
  }

  Future<void> _loadKnownLocations() async {
    try {
      final locs = await context.read<AppState>().api.getKnownLocations();
      if (mounted) setState(() => _knownLocations = locs);
    } catch (_) {}
  }

  @override
  void dispose() {
    _quoteTimer?.cancel();
    _tabCtrl.dispose();
    _pickupSearchCtrl.dispose();
    _destSearchCtrl.dispose();
    _detailsCtrl.dispose();
    _receiverNameCtrl.dispose();
    _receiverPhoneCtrl.dispose();
    _declaredValueCtrl.dispose();
    _trackCodeCtrl.dispose();
    _trackPhoneCtrl.dispose();
    super.dispose();
  }

  void _scheduleGroupQuote({bool immediate = false}) {
    _quoteTimer?.cancel();
    final app = context.read<AppState>();
    if (_requestType != 'DELIVERY' || !app.groupDeliveryPolicy.enabled) {
      if (mounted && (_groupQuote != null || _quotingGroup)) {
        setState(() {
          _groupQuote = null;
          _quotingGroup = false;
        });
      }
      return;
    }
    _quoteTimer = Timer(
      Duration(milliseconds: immediate ? 50 : 320),
      _fetchGroupQuote,
    );
  }

  Future<void> _fetchGroupQuote() async {
    if (!mounted) return;
    final app = context.read<AppState>();
    if (_requestType != 'DELIVERY' || !app.groupDeliveryPolicy.enabled) return;
    setState(() => _quotingGroup = true);
    try {
      final q = await app.api.quoteGroupDelivery({
        'sourceType': 'DISPATCH_BATCH',
        'pickupLat': _pickupLat,
        'pickupLng': _pickupLng,
        'dropoffLat': _destLat,
        'dropoffLng': _destLng,
        'deliveryAddress': _destLabel,
        'distanceKm': double.parse(_distanceKm.toStringAsFixed(2)),
        'vehicleType': _vehicleType,
        'urgency': _urgency,
        'standardFeeOverride': _estimatedFare(app.policy),
      });
      if (mounted) {
        setState(() => _groupQuote = q);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _groupQuote = null);
      }
    } finally {
      if (mounted) setState(() => _quotingGroup = false);
    }
  }

  Future<void> _recalculateRoute() async {
    final app = context.read<AppState>();
    setState(() => _calculatingRoute = true);
    final route = await app.api.getOsrmRoute(
      _pickupLat,
      _pickupLng,
      _destLat,
      _destLng,
    );
    if (!mounted) return;
    if (route != null) {
      setState(() {
        _distanceKm = route.distanceKm < 0.2 ? 0.2 : route.distanceKm;
        _routePoints =
            route.geometry.map((p) => LatLng(p[0], p[1])).toList();
        _calculatingRoute = false;
      });
    } else {
      final fallback = AppConfig.haversineKm(
          _pickupLat, _pickupLng, _destLat, _destLng);
      setState(() {
        _distanceKm = fallback < 0.2 ? 0.2 : fallback;
        _routePoints = [
          LatLng(_pickupLat, _pickupLng),
          LatLng(_destLat, _destLng),
        ];
        _calculatingRoute = false;
      });
    }
    _scheduleGroupQuote(immediate: true);
  }

  Future<void> _searchPlaces(String query, bool isPickup) async {
    final trimmed = query.trim();
    if (trimmed.isEmpty) {
      setState(() => _searchResults = []);
      return;
    }
    final app = context.read<AppState>();
    setState(() {
      _searchingPickup = isPickup;
      _searchingPlaces = true;
    });
    try {
      final res = await app.api.searchOsmPlaces(trimmed);
      if (mounted) {
        setState(() => _searchResults = res);
      }
    } finally {
      if (mounted) setState(() => _searchingPlaces = false);
    }
  }

  void _applyPlace(OsmPlaceResult place) {
    setState(() {
      if (_searchingPickup) {
        _pickupLat = place.lat;
        _pickupLng = place.lng;
        _pickupLabel = place.displayName;
        _pickupSearchCtrl.text = place.displayName;
      } else {
        _destLat = place.lat;
        _destLng = place.lng;
        _destLabel = place.displayName;
        _destSearchCtrl.text = place.displayName;
      }
      _searchResults = [];
    });
    _recalculateRoute();
  }

  double _estimatedFare(PlatformPolicy p) {
    final base = _requestType == 'RIDE' ? p.rideBaseFare : p.deliveryBaseFee;
    final perKm = _requestType == 'RIDE' ? p.ridePerKmRate : p.deliveryPerKmRate;
    final vehicleMult = _vehicleType == 'TRUCK'
        ? 2.2
        : (_vehicleType == 'VAN'
            ? 1.6
            : (_vehicleType == 'CAR' ? 1.25 : 1.0));
    final baseFeeRounded = base.roundToDouble();
    final distanceFee = (_distanceKm * perKm * vehicleMult).roundToDouble();
    final urgencySurcharge = _urgency == 'EXPRESS'
        ? ((baseFeeRounded + distanceFee) * (p.expressMultiplier - 1.0))
            .roundToDouble()
        : 0.0;
    final sub = baseFeeRounded + distanceFee + urgencySurcharge;
    final vat = sub * (p.taxRatePercent / 100.0);
    return (sub + vat).roundToDouble();
  }

  double _effectiveFare(PlatformPolicy p) {
    final std = _estimatedFare(p);
    if (_requestType == 'DELIVERY' &&
        _deliveryMode == 'GROUP' &&
        _groupQuote != null &&
        _groupQuote!.eligible) {
      return math.min(std, _groupQuote!.sharedDeliveryFee);
    }
    return std;
  }

  Future<void> _submitDispatch() async {
    final app = context.read<AppState>();
    if (app.currentUser == null) {
      final ok = await AuthSheet.show(context);
      if (ok != true || !mounted) return;
    }
    if (_detailsCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter package or ride details.')),
      );
      return;
    }
    final useGroup = _requestType == 'DELIVERY' &&
        _deliveryMode == 'GROUP' &&
        _groupQuote != null &&
        _groupQuote!.eligible;
    setState(() => _submittingRequest = true);
    try {
      final created = await app.api.createDelivery({
        'requestType': _requestType,
        'pickupLocation': _pickupLabel,
        'pickupLat': _pickupLat,
        'pickupLng': _pickupLng,
        'destinationLocation': _destLabel,
        'destinationLat': _destLat,
        'destinationLng': _destLng,
        'packageOrRideDetails': _detailsCtrl.text.trim(),
        if (_receiverNameCtrl.text.trim().isNotEmpty)
          'receiverName': _receiverNameCtrl.text.trim(),
        if (_receiverPhoneCtrl.text.trim().isNotEmpty)
          'receiverPhone': _receiverPhoneCtrl.text.trim(),
        'declaredValue': double.tryParse(_declaredValueCtrl.text) ?? 0,
        'vehicleType': _vehicleType,
        'urgency': _urgency,
        'distanceKm': double.parse(_distanceKm.toStringAsFixed(2)),
        'paymentMethod': _paymentMethod,
        'deliveryMode': useGroup ? 'GROUP' : 'STANDARD',
        if (useGroup && _groupQuote!.roadName.isNotEmpty)
          'roadName': _groupQuote!.roadName,
        if (_groupQuote?.subCity != null && _groupQuote!.subCity!.isNotEmpty)
          'subCity': _groupQuote!.subCity,
      });
      await app.refreshWorkspace();
      if (!mounted) return;
      _trackCodeCtrl.text = created.trackingCode;
      setState(() => _trackedDelivery = created);

      if (_paymentMethod == 'CHAPA' || _paymentMethod == 'PAYO') {
        await PaymentGatewaySheet.show(
          context,
          gateway: _paymentMethod,
          transactionType: created.requestType,
          referenceId: created.id,
          referenceCode: created.trackingCode,
          title: '${created.requestType} ${created.trackingCode}',
          amountEtb: created.totalFee,
        );
      }
      _tabCtrl.animateTo(1);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _submittingRequest = false);
    }
  }

  Future<void> _trackNow([String? overrideCode]) async {
    final code = (overrideCode ?? _trackCodeCtrl.text).trim();
    if (code.isEmpty) return;
    final app = context.read<AppState>();
    setState(() {
      _trackingLoading = true;
      _trackError = null;
    });
    try {
      final d = await app.api.trackDelivery(
        code,
        receiverPhone: _trackPhoneCtrl.text.trim(),
      );
      if (mounted) {
        setState(() {
          _trackedDelivery = d;
          _trackingLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _trackError = e.toString();
          _trackingLoading = false;
        });
      }
    }
  }

  Future<void> _loadPartnerQueue() async {
    final app = context.read<AppState>();
    if (app.currentUser == null) return;
    setState(() {
      _partnerLoading = true;
      _partnerError = null;
    });
    try {
      final deliveriesFuture =
          app.api.getDeliveries(lat: app.userLat, lng: app.userLng);
      final groupsFuture = app.api
          .getPartnerDeliveryGroups(lat: app.userLat, lng: app.userLng)
          .catchError((_) => <DeliveryGroupRecord>[]);
      await Future.wait([deliveriesFuture, groupsFuture]);
      final deliveries = await deliveriesFuture;
      final groups = await groupsFuture;
      if (mounted) {
        setState(() {
          _partnerDeliveries = deliveries;
          _partnerGroups = groups;
          _partnerLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _partnerError = e.toString();
          _partnerLoading = false;
        });
      }
    }
  }

  Future<void> _claimPartnerGroup(DeliveryGroupRecord g) async {
    final app = context.read<AppState>();
    setState(() => _claimingGroupId = g.id);
    try {
      await app.api.claimDeliveryGroup(
        g.id,
        driverLat: app.userLat,
        driverLng: app.userLng,
      );
      await _loadPartnerQueue();
      await app.refreshWorkspace();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Route batch ${g.groupCode} (${g.memberCount} stops) claimed!',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _claimingGroupId = null);
    }
  }

  Future<void> _transitionPartnerGroupStop(
    DeliveryGroupRecord g,
    DeliveryGroupStopRecord stop,
    String nextStatus,
  ) async {
    String? otp;
    final needsOtp = (nextStatus == 'PICKED_UP' && stop.requiresPickupOtp) ||
        (nextStatus == 'DELIVERED' && stop.requiresDeliveryOtp);
    if (needsOtp) {
      final ctrl = TextEditingController();
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            'Stop #${stop.stopSequence} · ${nextStatus == 'PICKED_UP' ? 'Sender Pickup OTP' : 'Receiver Delivery OTP'}',
          ),
          content: TextField(
            controller: ctrl,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: '6-digit OTP'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Verify'),
            ),
          ],
        ),
      );
      otp = ctrl.text.trim();
      Future<void>.delayed(const Duration(milliseconds: 350), ctrl.dispose);
      if (ok != true) return;
    }

    final app = context.read<AppState>();
    final key = '${g.id}:${stop.id}:$nextStatus';
    setState(() => _transitioningGroupKey = key);
    try {
      await app.api.transitionDeliveryGroupStop(
        g.id,
        stop.id,
        status: nextStatus,
        otp: otp,
        driverLat: app.userLat,
        driverLng: app.userLng,
      );
      await _loadPartnerQueue();
      await app.refreshWorkspace();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _transitioningGroupKey = null);
    }
  }

  Future<void> _partnerTransition(DeliveryRecord d, String nextStatus,
      {bool needsOtp = false}) async {
    String? otp;
    if (needsOtp) {
      final ctrl = TextEditingController();
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
              'Enter ${nextStatus == 'PICKED_UP' ? 'Sender Pickup' : 'Receiver Delivery'} OTP'),
          content: TextField(
            controller: ctrl,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: '6-digit OTP'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Verify'),
            ),
          ],
        ),
      );
      otp = ctrl.text.trim();
      Future<void>.delayed(const Duration(milliseconds: 350), ctrl.dispose);
      if (ok != true) return;
    }
    final app = context.read<AppState>();
    setState(() => _transitioningDeliveryId = d.id);
    try {
      await app.api.transitionDelivery(
        d.id,
        status: nextStatus,
        otp: otp,
        driverLat: app.userLat,
        driverLng: app.userLng,
      );
      await _loadPartnerQueue();
      await app.refreshWorkspace();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _transitioningDeliveryId = null);
    }
  }

  Future<void> _raiseDisputeOrConflict(DeliveryRecord d) async {
    final ctrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Report Issue / Freeze Escrow'),
        content: TextField(
          controller: ctrl,
          maxLines: 3,
          decoration: const InputDecoration(
            labelText: 'Reason / Details',
            hintText: 'Describe missing item, delay, or conflict...',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.danger),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Freeze Escrow'),
          ),
        ],
      ),
    );
    final reason = ctrl.text.trim();
    Future<void>.delayed(const Duration(milliseconds: 350), ctrl.dispose);
    if (ok == true && reason.isNotEmpty) {
      final app = context.read<AppState>();
      setState(() => _submittingConflict = true);
      try {
        await app.api.raiseDispute(d.id, reason);
        await _trackNow(d.trackingCode);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
                content: Text('Escrow frozen and dispute logged for review.')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(e.toString())));
        }
      } finally {
        if (mounted) setState(() => _submittingConflict = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();

    return Column(
      children: [
        Container(
          color: AppTheme.cardBg,
          child: TabBar(
            controller: _tabCtrl,
            labelColor: AppTheme.primary,
            indicatorColor: AppTheme.primary,
            onTap: (i) {
              if (i == 2) _loadPartnerQueue();
            },
            tabs: [
              Tab(text: app.t('tab_request_ride')),
              Tab(text: app.t('tab_track_live')),
              Tab(text: app.t('tab_partner')),
            ],
          ),
        ),
        Expanded(
          child: TabBarView(
            controller: _tabCtrl,
            children: [
              _buildRequestTab(app),
              _buildTrackTab(app),
              _buildPartnerTab(app),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildRequestTab(AppState app) {
    final bottomPad = app.cartCount > 0 ? 84.0 : 20.0;
    return ListView(
      padding: EdgeInsets.fromLTRB(14, 12, 14, bottomPad),
      children: [
        SegmentedButton<String>(
          segments: const [
            ButtonSegment(
                value: 'DELIVERY',
                label: Text('Package Delivery'),
                icon: Icon(Icons.inventory_2_outlined, size: 17)),
            ButtonSegment(
                value: 'RIDE',
                label: Text('Passenger Ride'),
                icon: Icon(Icons.directions_car_outlined, size: 17)),
          ],
          selected: {_requestType},
          onSelectionChanged: (s) {
            setState(() {
              _requestType = s.first;
              if (_requestType != 'DELIVERY') {
                _deliveryMode = 'STANDARD';
              }
            });
            _scheduleGroupQuote(immediate: true);
          },
        ),
        const SizedBox(height: 10),

        // Interactive Map Pin Selector
        ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: SizedBox(
            height: 200,
            child: FlutterMap(
              options: MapOptions(
                initialCenter: LatLng(_pickupLat, _pickupLng),
                initialZoom: 12.3,
                onTap: (_, pt) {
                  setState(() {
                    if (_pinTargetIsPickup) {
                      _pickupLat = pt.latitude;
                      _pickupLng = pt.longitude;
                      _pickupLabel =
                          'Pinned (${pt.latitude.toStringAsFixed(4)}, ${pt.longitude.toStringAsFixed(4)})';
                    } else {
                      _destLat = pt.latitude;
                      _destLng = pt.longitude;
                      _destLabel =
                          'Pinned (${pt.latitude.toStringAsFixed(4)}, ${pt.longitude.toStringAsFixed(4)})';
                    }
                  });
                  _recalculateRoute();
                },
              ),
              children: [
                TileLayer(
                  urlTemplate:
                      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'com.nearestyou.mobile',
                ),
                if (_routePoints.isNotEmpty)
                  PolylineLayer(
                    polylines: [
                      Polyline(
                        points: _routePoints,
                        strokeWidth: 4,
                        color: AppTheme.primary,
                      ),
                    ],
                  ),
                MarkerLayer(
                  markers: [
                    Marker(
                      point: LatLng(_pickupLat, _pickupLng),
                      width: 34,
                      height: 34,
                      child: const Icon(Icons.trip_origin_rounded,
                          color: Colors.green, size: 28),
                    ),
                    Marker(
                      point: LatLng(_destLat, _destLng),
                      width: 34,
                      height: 34,
                      child: const Icon(Icons.location_on_rounded,
                          color: AppTheme.danger, size: 32),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            ChoiceChip(
              selected: _pinTargetIsPickup,
              onSelected: (_) => setState(() => _pinTargetIsPickup = true),
              label: const Text('Tap Map: Pickup'),
            ),
            const SizedBox(width: 8),
            ChoiceChip(
              selected: !_pinTargetIsPickup,
              onSelected: (_) => setState(() => _pinTargetIsPickup = false),
              label: const Text('Tap Map: Destination'),
            ),
            const Spacer(),
            if (_calculatingRoute)
              const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                  SizedBox(width: 6),
                  Text(
                    'Routing...',
                    style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppTheme.primary),
                  ),
                ],
              )
            else
              Text(
                '${_distanceKm.toStringAsFixed(1)} km',
                style: const TextStyle(
                    fontWeight: FontWeight.w800, color: AppTheme.primary),
              ),
          ],
        ),
        if (_knownLocations.isNotEmpty) ...[
          const SizedBox(height: 8),
          SizedBox(
            height: 36,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: _knownLocations.take(12).length,
              separatorBuilder: (_, __) => const SizedBox(width: 6),
              itemBuilder: (_, i) {
                final loc = _knownLocations[i];
                return ActionChip(
                  label: Text(loc.name, style: const TextStyle(fontSize: 11.5)),
                  onPressed: () {
                    setState(() {
                      if (_pinTargetIsPickup) {
                        _pickupLat = loc.latitude;
                        _pickupLng = loc.longitude;
                        _pickupLabel = '${loc.name}, ${loc.subCity}';
                        _pickupSearchCtrl.text = _pickupLabel;
                      } else {
                        _destLat = loc.latitude;
                        _destLng = loc.longitude;
                        _destLabel = '${loc.name}, ${loc.subCity}';
                        _destSearchCtrl.text = _destLabel;
                      }
                    });
                    _recalculateRoute();
                  },
                );
              },
            ),
          ),
        ],
        const SizedBox(height: 10),
        TextField(
          controller: _pickupSearchCtrl,
          decoration: InputDecoration(
            labelText: 'Pickup: $_pickupLabel',
            hintText: 'Search Addis street / landmark...',
            suffixIcon: _searchingPlaces && _searchingPickup
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                : IconButton(
                    icon: const Icon(Icons.search_rounded),
                    onPressed: _searchingPlaces
                        ? null
                        : () => _searchPlaces(_pickupSearchCtrl.text, true),
                  ),
          ),
          onSubmitted: (v) => _searchPlaces(v, true),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _destSearchCtrl,
          decoration: InputDecoration(
            labelText: 'Destination: $_destLabel',
            hintText: 'Search destination...',
            suffixIcon: _searchingPlaces && !_searchingPickup
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                : IconButton(
                    icon: const Icon(Icons.search_rounded),
                    onPressed: _searchingPlaces
                        ? null
                        : () => _searchPlaces(_destSearchCtrl.text, false),
                  ),
          ),
          onSubmitted: (v) => _searchPlaces(v, false),
        ),
        if (_searchResults.isNotEmpty)
          Card(
            margin: const EdgeInsets.only(top: 6),
            child: Column(
              children: _searchResults
                  .take(4)
                  .map(
                    (r) => ListTile(
                      dense: true,
                      leading: const Icon(Icons.place_outlined, size: 18),
                      title: Text(r.displayName,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12)),
                      onTap: () => _applyPlace(r),
                    ),
                  )
                  .toList(),
            ),
          ),
        const SizedBox(height: 10),
        TextField(
          controller: _detailsCtrl,
          decoration: InputDecoration(
            labelText: _requestType == 'RIDE'
                ? 'Passenger & Trip Notes *'
                : 'Package Description & Weight *',
          ),
        ),
        const SizedBox(height: 8),
        if (_requestType == 'DELIVERY') ...[
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _receiverNameCtrl,
                  decoration: const InputDecoration(labelText: 'Receiver Name'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _receiverPhoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration:
                      const InputDecoration(labelText: 'Receiver Phone (OTP)'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
        ],
        Row(
          children: [
            Expanded(
              child: DropdownButtonFormField<String>(
                value: _vehicleType,
                decoration: const InputDecoration(labelText: 'Vehicle'),
                items: const [
                  DropdownMenuItem(value: 'MOTORCYCLE', child: Text('Motorcycle')),
                  DropdownMenuItem(value: 'CAR', child: Text('Car')),
                  DropdownMenuItem(value: 'VAN', child: Text('Van')),
                  DropdownMenuItem(value: 'TRUCK', child: Text('Truck')),
                ],
                onChanged: (v) {
                  setState(() => _vehicleType = v ?? 'MOTORCYCLE');
                  _scheduleGroupQuote(immediate: true);
                },
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: DropdownButtonFormField<String>(
                value: _urgency,
                decoration: const InputDecoration(labelText: 'Priority'),
                items: const [
                  DropdownMenuItem(value: 'STANDARD', child: Text('Standard')),
                  DropdownMenuItem(value: 'EXPRESS', child: Text('Express')),
                ],
                onChanged: (v) {
                  setState(() => _urgency = v ?? 'STANDARD');
                  _scheduleGroupQuote(immediate: true);
                },
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        DropdownButtonFormField<String>(
          value: _paymentMethod,
          decoration: const InputDecoration(labelText: 'Payment Method'),
          items: const [
            DropdownMenuItem(value: 'CHAPA', child: Text('Chapa (Escrow)')),
            DropdownMenuItem(value: 'PAYO', child: Text('Payo Transfer')),
            DropdownMenuItem(value: 'TELEBIRR', child: Text('Telebirr')),
            DropdownMenuItem(value: 'CASH', child: Text('Cash on Delivery')),
          ],
          onChanged: (v) => setState(() => _paymentMethod = v ?? 'CHAPA'),
        ),
        if (_requestType == 'DELIVERY' && app.groupDeliveryPolicy.enabled) ...[
          const SizedBox(height: 12),
          Row(
            children: [
              const Icon(Icons.alt_route_rounded,
                  size: 16, color: AppTheme.primary),
              const SizedBox(width: 6),
              const Expanded(
                child: Text(
                  'Delivery Mode',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800),
                ),
              ),
              if (_quotingGroup)
                const SizedBox(
                  width: 15,
                  height: 15,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
            ],
          ),
          const SizedBox(height: 8),
          _deliveryModeOption(
            selected: _deliveryMode == 'STANDARD',
            title: 'Standard Delivery',
            subtitle:
                'Direct dedicated courier · ETA ~${_groupQuote?.standardEstimatedMinutes ?? 30} min',
            price: AppConfig.formatEtb(_estimatedFare(app.policy)),
            onTap: () => setState(() => _deliveryMode = 'STANDARD'),
          ),
          const SizedBox(height: 6),
          _deliveryModeOption(
            selected: _deliveryMode == 'GROUP',
            enabled: _groupQuote?.eligible == true,
            title: 'Smart Group Delivery (Same Road)',
            subtitle: _groupQuote != null && _groupQuote!.eligible
                ? '${_groupQuote!.roadName} · ${_groupQuote!.matchedExistingGroup ? 'Join ${_groupQuote!.matchingGroupCode} (${_groupQuote!.currentMemberCount}/${_groupQuote!.maxCapacity})' : 'Opens ${_groupQuote!.maxWaitMinutes}m corridor batch'} · ETA ~${_groupQuote!.estimatedDeliveryMinutes} min'
                : (_quotingGroup
                    ? 'Matching corridor & calculating shared route fee...'
                    : (_groupQuote?.reason ??
                        'Group batch unavailable for this route')),
            price: _groupQuote != null && _groupQuote!.eligible
                ? AppConfig.formatEtb(
                    math.min(_estimatedFare(app.policy),
                        _groupQuote!.sharedDeliveryFee),
                  )
                : 'N/A',
            savingsText: _groupQuote != null &&
                    _groupQuote!.eligible &&
                    _estimatedFare(app.policy) >
                        math.min(_estimatedFare(app.policy),
                            _groupQuote!.sharedDeliveryFee)
                ? 'Save ${AppConfig.formatEtb(_estimatedFare(app.policy) - math.min(_estimatedFare(app.policy), _groupQuote!.sharedDeliveryFee))} (${_groupQuote!.savingsPercent.toStringAsFixed(0)}%)'
                : null,
            onTap: _groupQuote?.eligible == true
                ? () => setState(() => _deliveryMode = 'GROUP')
                : null,
          ),
        ],
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppTheme.surfaceBg,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppTheme.border),
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Standard Route Fare (incl. VAT)',
                      style: TextStyle(fontSize: 12, color: AppTheme.mutedInk)),
                  Text(AppConfig.formatEtb(_estimatedFare(app.policy)),
                      style: const TextStyle(
                          fontSize: 12.5, fontWeight: FontWeight.w700)),
                ],
              ),
              if (_requestType == 'DELIVERY' &&
                  _deliveryMode == 'GROUP' &&
                  _groupQuote?.eligible == true &&
                  _estimatedFare(app.policy) > _effectiveFare(app.policy)) ...[
                const SizedBox(height: 4),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Smart Group Discount',
                        style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: AppTheme.primary)),
                    Text(
                      '-${AppConfig.formatEtb(_estimatedFare(app.policy) - _effectiveFare(app.policy))}',
                      style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: AppTheme.primary),
                    ),
                  ],
                ),
              ],
              const Divider(height: 14),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Payable Total',
                      style:
                          TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800)),
                  Text(
                    AppConfig.formatEtb(_effectiveFare(app.policy)),
                    style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: AppTheme.primary),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _submittingRequest ? null : _submitDispatch,
            child: LoadingLabelRow(
              loading: _submittingRequest,
              icon: Icons.shield_outlined,
              label:
                  'Confirm Protected Dispatch (${AppConfig.formatEtb(_effectiveFare(app.policy))})',
              loadingLabel: 'Dispatching...',
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildTrackTab(AppState app) {
    final d = _trackedDelivery;
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        TextField(
          controller: _trackCodeCtrl,
          decoration: const InputDecoration(
            labelText: 'Tracking Code * (e.g. DLV-...)',
            prefixIcon: Icon(Icons.qr_code_2_rounded),
          ),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _trackPhoneCtrl,
          keyboardType: TextInputType.phone,
          decoration: const InputDecoration(
            labelText: 'Receiver Phone (optional for receiver details & OTP)',
            prefixIcon: Icon(Icons.phone_outlined),
          ),
        ),
        const SizedBox(height: 10),
        ElevatedButton(
          onPressed: _trackingLoading ? null : () => _trackNow(),
          child: LoadingLabelRow(
            loading: _trackingLoading,
            icon: Icons.track_changes_rounded,
            label: 'Track Live',
            loadingLabel: 'Tracking...',
          ),
        ),
        if (_trackError != null) ...[
          const SizedBox(height: 10),
          Text(_trackError!, style: const TextStyle(color: AppTheme.danger)),
        ],
        if (d != null) ...[
          const SizedBox(height: 14),
          if (d.pickupLat != null && d.destinationLat != null)
            ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: SizedBox(
                height: 190,
                child: FlutterMap(
                  options: MapOptions(
                    initialCenter: LatLng(d.pickupLat!, d.pickupLng!),
                    initialZoom: 12.5,
                  ),
                  children: [
                    TileLayer(
                      urlTemplate:
                          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.nearestyou.mobile',
                    ),
                    MarkerLayer(
                      markers: [
                        Marker(
                          point: LatLng(d.pickupLat!, d.pickupLng!),
                          width: 32,
                          height: 32,
                          child: const Icon(Icons.trip_origin_rounded,
                              color: Colors.green, size: 26),
                        ),
                        Marker(
                          point: LatLng(d.destinationLat!, d.destinationLng!),
                          width: 32,
                          height: 32,
                          child: const Icon(Icons.location_on_rounded,
                              color: AppTheme.danger, size: 30),
                        ),
                        if (d.driverLat != null && d.driverLng != null)
                          Marker(
                            point: LatLng(d.driverLat!, d.driverLng!),
                            width: 34,
                            height: 34,
                            child: const Icon(Icons.delivery_dining_rounded,
                                color: AppTheme.primary, size: 30),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(d.trackingCode,
                          style: const TextStyle(
                              fontWeight: FontWeight.w800, fontSize: 15)),
                      Chip(
                        label: Text(d.status,
                            style: const TextStyle(
                                fontWeight: FontWeight.w700, fontSize: 11.5)),
                      ),
                    ],
                  ),
                  Text('From: ${d.pickupLocation}',
                      style: const TextStyle(fontSize: 12.5)),
                  Text('To: ${d.destinationLocation}',
                      style: const TextStyle(fontSize: 12.5)),
                  const SizedBox(height: 6),
                  Text(
                    'Total: ${AppConfig.formatEtb(d.totalFee > 0 ? d.totalFee : d.escrowAmount)} · Escrow: ${d.escrowStatus ?? 'N/A'}',
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, color: AppTheme.primary),
                  ),
                  if (d.deliveryMode == 'GROUP' || d.deliveryGroupId != null)
                    Container(
                      margin: const EdgeInsets.only(top: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppTheme.primaryLight.withValues(alpha: 0.4),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                            color: AppTheme.primary.withValues(alpha: 0.3)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Smart Group Route${d.roadName != null ? ' · ${d.roadName}' : ''}${d.stopSequence != null ? ' · Stop #${d.stopSequence}' : ''}',
                            style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: AppTheme.primary),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Standard ${AppConfig.formatEtb(d.originalDeliveryFee ?? d.totalFee)} → Shared ${AppConfig.formatEtb(d.sharedDeliveryFee ?? d.totalFee)} · Saved ${AppConfig.formatEtb(d.deliverySavings ?? 0)}',
                            style: const TextStyle(
                                fontSize: 11.5, color: AppTheme.ink),
                          ),
                        ],
                      ),
                    ),
                  if (d.pickupOtp != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text('Pickup OTP: ${d.pickupOtp}',
                          style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              color: AppTheme.ink)),
                    ),
                  if (d.deliveryOtp != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Text('Receiver Delivery OTP: ${d.deliveryOtp}',
                          style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              color: AppTheme.primary)),
                    ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      // Parcel receiver / sender / driver can inspect Payment Details!
                      ElevatedButton.icon(
                        onPressed: () => PaymentDetailsSheet.show(
                          context,
                          transactionType: d.requestType,
                          referenceId: d.id,
                          title: 'Payment Details · ${d.trackingCode}',
                          preloadedSummary: d.paymentDetails,
                        ),
                        icon: const Icon(Icons.receipt_long_rounded, size: 17),
                        label: Text(app.t('open_payment_details')),
                      ),
                      if (d.status != 'COMPLETED' &&
                          d.status != 'CANCELLED' &&
                          d.status != 'DISPUTED')
                        OutlinedButton(
                          onPressed: _submittingConflict
                              ? null
                              : () => _raiseDisputeOrConflict(d),
                          child: LoadingLabelRow(
                            loading: _submittingConflict,
                            icon: Icons.gavel_rounded,
                            label: 'Freeze Escrow',
                            loadingLabel: 'Freezing Escrow...',
                            indicatorColor: AppTheme.danger,
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildPartnerTab(AppState app) {
    if (app.currentUser == null) {
      return Center(
        child: ElevatedButton(
          onPressed: () => AuthSheet.show(context),
          child: const Text('Sign In to View Partner Dispatch Queue'),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadPartnerQueue,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Nearby Dispatch Queue (${_partnerDeliveries.length})',
                  style: const TextStyle(
                      fontWeight: FontWeight.w800, fontSize: 16),
                ),
              ),
              IconButton(
                onPressed: _loadPartnerQueue,
                icon: const Icon(Icons.refresh_rounded),
              ),
            ],
          ),
          if (_partnerError != null)
            Text(_partnerError!,
                style: const TextStyle(color: AppTheme.danger)),
          if (_partnerLoading)
            const Center(
                child: Padding(
              padding: EdgeInsets.all(24),
              child: CircularProgressIndicator(),
            ))
          else ...[
            if (_partnerGroups.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                'Grouped Road Route Batches (${_partnerGroups.length})',
                style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14.5,
                    color: AppTheme.primary),
              ),
              const SizedBox(height: 8),
              ..._partnerGroups.map((g) => _buildPartnerGroupCard(app, g)),
              const Divider(height: 22),
              Text(
                'Individual Jobs (${_partnerDeliveries.length})',
                style:
                    const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
              ),
              const SizedBox(height: 8),
            ],
            ..._partnerDeliveries.map((d) {
              final isMine =
                  app.currentUser!.allUids.contains(d.driverUid ?? '');
              return Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(d.trackingCode,
                              style: const TextStyle(
                                  fontWeight: FontWeight.w800, fontSize: 14)),
                          Text(d.status,
                              style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 12,
                                  color: AppTheme.primary)),
                        ],
                      ),
                      Text(d.packageOrRideDetails,
                          style: const TextStyle(fontSize: 12.5)),
                      Text('Pickup: ${d.pickupLocation}',
                          style: const TextStyle(
                              fontSize: 11.5, color: AppTheme.mutedInk)),
                      Text('Drop: ${d.destinationLocation}',
                          style: const TextStyle(
                              fontSize: 11.5, color: AppTheme.mutedInk)),
                      const SizedBox(height: 6),
                      Text(
                        '${AppConfig.formatEtb(d.totalFee)} · ${d.distanceKm.toStringAsFixed(1)} km',
                        style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            color: AppTheme.primary),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        children: [
                          if (d.status == 'REQUESTED' ||
                              d.status == 'PENDING_DRIVER')
                            ElevatedButton(
                              onPressed: _transitioningDeliveryId == d.id
                                  ? null
                                  : () => _partnerTransition(d, 'ASSIGNED'),
                              child: LoadingLabelRow(
                                loading: _transitioningDeliveryId == d.id,
                                label: 'Accept Job',
                                loadingLabel: 'Accepting...',
                              ),
                            ),
                          if (isMine && d.status == 'ASSIGNED')
                            ElevatedButton(
                              onPressed: _transitioningDeliveryId == d.id
                                  ? null
                                  : () => _partnerTransition(
                                        d,
                                        'PICKED_UP',
                                        needsOtp: d.pickupOtpRequired,
                                      ),
                              child: LoadingLabelRow(
                                loading: _transitioningDeliveryId == d.id,
                                label: 'Confirm Pickup (OTP)',
                                loadingLabel: 'Updating...',
                              ),
                            ),
                          if (isMine && d.status == 'PICKED_UP')
                            ElevatedButton(
                              onPressed: _transitioningDeliveryId == d.id
                                  ? null
                                  : () => _partnerTransition(
                                        d,
                                        'COMPLETED',
                                        needsOtp: d.deliveryOtpRequired,
                                      ),
                              child: LoadingLabelRow(
                                loading: _transitioningDeliveryId == d.id,
                                label: 'Complete Dropoff (OTP)',
                                loadingLabel: 'Completing...',
                              ),
                            ),
                          OutlinedButton(
                            onPressed: () => PaymentDetailsSheet.show(
                              context,
                              transactionType: d.requestType,
                              referenceId: d.id,
                              title: 'Payment · ${d.trackingCode}',
                              preloadedSummary: d.paymentDetails,
                            ),
                            child: const Text('Payment Details'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            }),
          ],
        ],
      ),
    );
  }

  Widget _deliveryModeOption({
    required bool selected,
    bool enabled = true,
    required String title,
    required String subtitle,
    required String price,
    String? savingsText,
    VoidCallback? onTap,
  }) {
    return InkWell(
      onTap: enabled ? onTap : null,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: !enabled
              ? AppTheme.surfaceBg
              : selected
                  ? AppTheme.primaryLight.withValues(alpha: 0.45)
                  : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected && enabled ? AppTheme.primary : AppTheme.border,
            width: selected && enabled ? 1.5 : 1,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              selected && enabled
                  ? Icons.radio_button_checked_rounded
                  : Icons.radio_button_off_rounded,
              size: 18,
              color: !enabled
                  ? AppTheme.mutedInk
                  : selected
                      ? AppTheme.primary
                      : AppTheme.mutedInk,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: enabled ? AppTheme.ink : AppTheme.mutedInk,
                          ),
                        ),
                      ),
                      Text(
                        price,
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: enabled ? AppTheme.primary : AppTheme.mutedInk,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: AppTheme.mutedInk,
                    ),
                  ),
                  if (savingsText != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      savingsText,
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color: AppTheme.primary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPartnerGroupCard(AppState app, DeliveryGroupRecord g) {
    final isMine = app.currentUser!.allUids.contains(g.driverUid ?? '');
    final isUnclaimed = g.driverUid == null || g.driverUid!.isEmpty;
    final showMap = _expandedGroupMaps.contains(g.id);
    final polyPoints = g.routePolyline
        .where((p) => p.length >= 2)
        .map((p) => LatLng(p[0], p[1]))
        .toList();

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(
          color: isMine ? AppTheme.primary : AppTheme.border,
          width: isMine ? 1.4 : 1,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.route_rounded,
                    size: 18, color: AppTheme.primary),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    '${g.groupCode} · ${g.roadName}',
                    style: const TextStyle(
                        fontWeight: FontWeight.w800, fontSize: 14),
                  ),
                ),
                Text(
                  g.status.replaceAll('_', ' '),
                  style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 11.5,
                      color: AppTheme.primary),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              '${g.memberCount}/${g.maxCapacity} stops · ${g.totalRouteDistanceKm.toStringAsFixed(1)} km · ~${g.estimatedRouteMinutes}m · Route Fee ${AppConfig.formatEtb(g.combinedRouteFee)}',
              style: const TextStyle(fontSize: 12, color: AppTheme.mutedInk),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                if (isUnclaimed && g.status == 'READY_FOR_DISPATCH')
                  ElevatedButton(
                    onPressed: _claimingGroupId == g.id
                        ? null
                        : () => _claimPartnerGroup(g),
                    child: LoadingLabelRow(
                      loading: _claimingGroupId == g.id,
                      icon: Icons.assignment_turned_in_outlined,
                      label: 'Claim Route Batch (${g.memberCount} stops)',
                      loadingLabel: 'Claiming...',
                    ),
                  ),
                OutlinedButton.icon(
                  onPressed: () {
                    setState(() {
                      if (showMap) {
                        _expandedGroupMaps.remove(g.id);
                      } else {
                        _expandedGroupMaps.add(g.id);
                      }
                    });
                  },
                  icon: Icon(
                    showMap ? Icons.map_rounded : Icons.map_outlined,
                    size: 16,
                  ),
                  label: Text(showMap ? 'Hide Route Map' : 'View Route Map'),
                ),
              ],
            ),
            if (isUnclaimed && g.status == 'FORMING')
              const Padding(
                padding: EdgeInsets.only(top: 6),
                child: Text(
                  'Batch is still open for nearby road orders and will auto-dispatch shortly.',
                  style: TextStyle(fontSize: 11.5, color: AppTheme.mutedInk),
                ),
              ),
            if (showMap) ...[
              const SizedBox(height: 10),
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: SizedBox(
                  height: 190,
                  child: FlutterMap(
                    options: MapOptions(
                      initialCenter: LatLng(g.hubLat, g.hubLng),
                      initialZoom: 12.5,
                    ),
                    children: [
                      TileLayer(
                        urlTemplate:
                            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                        userAgentPackageName: 'com.nearestyou.mobile',
                      ),
                      if (polyPoints.length >= 2)
                        PolylineLayer(
                          polylines: [
                            Polyline(
                              points: polyPoints,
                              strokeWidth: 4,
                              color: AppTheme.primary,
                            ),
                          ],
                        ),
                      MarkerLayer(
                        markers: [
                          Marker(
                            point: LatLng(g.hubLat, g.hubLng),
                            width: 32,
                            height: 32,
                            child: Container(
                              decoration: const BoxDecoration(
                                color: AppTheme.ink,
                                shape: BoxShape.circle,
                              ),
                              alignment: Alignment.center,
                              child: const Text('H',
                                  style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800)),
                            ),
                          ),
                          ...g.stops
                              .where((s) =>
                                  s.dropoffLat != null && s.dropoffLng != null)
                              .map(
                                (s) => Marker(
                                  point: LatLng(s.dropoffLat!, s.dropoffLng!),
                                  width: 30,
                                  height: 30,
                                  child: Container(
                                    decoration: BoxDecoration(
                                      color: s.stopStatus == 'DELIVERED'
                                          ? Colors.grey
                                          : s.stopStatus == 'PICKED_UP'
                                              ? AppTheme.primary
                                              : AppTheme.danger,
                                      shape: BoxShape.circle,
                                      border: Border.all(
                                          color: Colors.white, width: 2),
                                    ),
                                    alignment: Alignment.center,
                                    child: Text(
                                      '${s.stopSequence}',
                                      style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800),
                                    ),
                                  ),
                                ),
                              ),
                          if (g.driverLat != null && g.driverLng != null)
                            Marker(
                              point: LatLng(g.driverLat!, g.driverLng!),
                              width: 32,
                              height: 32,
                              child: const Icon(Icons.delivery_dining_rounded,
                                  color: AppTheme.primary, size: 28),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
            const Divider(height: 18),
            ...g.stops.map((s) {
              final pickupKey = '${g.id}:${s.id}:PICKED_UP';
              final deliverKey = '${g.id}:${s.id}:DELIVERED';
              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppTheme.surfaceBg,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: AppTheme.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Stop #${s.stopSequence} · ${s.orderNumberOrCode} (${s.customerName})',
                            style: const TextStyle(
                                fontWeight: FontWeight.w800, fontSize: 12.5),
                          ),
                        ),
                        Text(
                          s.stopStatus,
                          style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 11,
                              color: AppTheme.primary),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${s.pickupLabel} → ${s.dropoffLabel}',
                      style: const TextStyle(
                          fontSize: 11.5, color: AppTheme.mutedInk),
                    ),
                    Text(
                      'Shared Fee: ${AppConfig.formatEtb(s.sharedDeliveryFee)} (Saved ${AppConfig.formatEtb(s.savingsEtb)})',
                      style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.primary),
                    ),
                    if ((isMine || s.canPartnerAdvance) &&
                        (s.stopStatus == 'PENDING' ||
                            s.stopStatus == 'PICKED_UP')) ...[
                      const SizedBox(height: 6),
                      if (s.stopStatus == 'PENDING')
                        ElevatedButton(
                          onPressed: _transitioningGroupKey == pickupKey
                              ? null
                              : () => _transitionPartnerGroupStop(
                                  g, s, 'PICKED_UP'),
                          child: LoadingLabelRow(
                            loading: _transitioningGroupKey == pickupKey,
                            label: s.requiresPickupOtp
                                ? 'Mark Picked Up (OTP)'
                                : 'Mark Picked Up',
                            loadingLabel: 'Updating...',
                          ),
                        ),
                      if (s.stopStatus == 'PICKED_UP')
                        ElevatedButton(
                          onPressed: _transitioningGroupKey == deliverKey
                              ? null
                              : () => _transitionPartnerGroupStop(
                                  g, s, 'DELIVERED'),
                          child: LoadingLabelRow(
                            loading: _transitioningGroupKey == deliverKey,
                            label: s.requiresDeliveryOtp
                                ? 'Mark Delivered (OTP)'
                                : 'Mark Delivered',
                            loadingLabel: 'Completing...',
                          ),
                        ),
                    ],
                  ],
                ),
              );
            }),
          ],
        ),
      ),
    );
  }
}
