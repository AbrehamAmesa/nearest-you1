import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/config/app_config.dart';
import '../core/i18n/app_translations.dart';
import '../core/models/models.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/listing_policy.dart';
import '../widgets/design_system.dart';
import '../widgets/live_chat_sheet.dart';
import '../widgets/loading_helpers.dart';
import '../widgets/payment_gateway_sheet.dart';
import '../widgets/smart_image.dart';
import 'auth_sheet.dart';

class ListingDetailSheet extends StatefulWidget {
  final Listing listing;
  final Business business;

  const ListingDetailSheet({
    super.key,
    required this.listing,
    required this.business,
  });

  static Future<void> show(
    BuildContext context, {
    required Listing listing,
    required Business business,
  }) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.cardBg,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => ListingDetailSheet(listing: listing, business: business),
    );
  }

  @override
  State<ListingDetailSheet> createState() => _ListingDetailSheetState();
}

class _ListingDetailSheetState extends State<ListingDetailSheet> {
  final _dateCtrl = TextEditingController(
      text: DateTime.now()
          .add(const Duration(days: 1))
          .toIso8601String()
          .split('T')
          .first);
  final _endDateCtrl = TextEditingController(
      text: DateTime.now()
          .add(const Duration(days: 2))
          .toIso8601String()
          .split('T')
          .first);
  final _timeCtrl = TextEditingController(text: '10:00');
  final _notesCtrl = TextEditingController();
  final _paramDistanceCtrl = TextEditingController(text: '5');
  final _paramWorkersCtrl = TextEditingController(text: '1');
  final _paramAreaCtrl = TextEditingController(text: '20');
  final _paramHoursCtrl = TextEditingController(text: '2');
  String _paymentMethod = 'CHAPA';

  final _appNameCtrl = TextEditingController();
  final _appPhoneCtrl = TextEditingController();
  final _appSkillsCtrl = TextEditingController();
  final _appExpCtrl = TextEditingController(text: '2');
  final _appPayCtrl = TextEditingController();
  final _appCoverCtrl = TextEditingController();

  int _reviewRating = 5;
  final _reviewTxCtrl = TextEditingController();
  final _reviewCommentCtrl = TextEditingController();

  int _imagePage = 0;
  String? _busyAction;
  String? _statusMsg;

  bool get _busy => _busyAction != null;

  @override
  void initState() {
    super.initState();
    final app = context.read<AppState>();
    if (app.currentUser != null) {
      _appNameCtrl.text = app.currentUser!.fullName;
      _appPhoneCtrl.text = app.currentUser!.phoneNumber ?? '';
    }
    if (widget.listing.basePrice > 0) {
      _appPayCtrl.text = widget.listing.basePrice.round().toString();
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        context.read<AppState>().recordRecentlyViewed(widget.listing.id);
      }
    });
  }

  @override
  void dispose() {
    _dateCtrl.dispose();
    _endDateCtrl.dispose();
    _timeCtrl.dispose();
    _notesCtrl.dispose();
    _paramDistanceCtrl.dispose();
    _paramWorkersCtrl.dispose();
    _paramAreaCtrl.dispose();
    _paramHoursCtrl.dispose();
    _appNameCtrl.dispose();
    _appPhoneCtrl.dispose();
    _appSkillsCtrl.dispose();
    _appExpCtrl.dispose();
    _appPayCtrl.dispose();
    _appCoverCtrl.dispose();
    _reviewTxCtrl.dispose();
    _reviewCommentCtrl.dispose();
    super.dispose();
  }

  double _estimatedServiceTotal() {
    final l = widget.listing;
    final pf = l.pricingFormula;
    if (pf == null || pf.isEmpty) {
      return l.effectivePrice;
    }
    final base = parseDouble(pf['baseFee'], l.effectivePrice);
    final perKm = parseDouble(pf['perKmRate']) *
        (double.tryParse(_paramDistanceCtrl.text) ?? 0);
    final perWorker = parseDouble(pf['perWorkerRate']) *
        (double.tryParse(_paramWorkersCtrl.text) ?? 1);
    final perSqm = parseDouble(pf['perSqmRate']) *
        (double.tryParse(_paramAreaCtrl.text) ?? 0);
    final vehicle = parseDouble(pf['vehicleFee']);
    final inspect = parseDouble(pf['inspectionFee']);
    final total = base + perKm + perWorker + perSqm + vehicle + inspect;
    final minCharge = l.minimumCharge ?? 0;
    return total < minCharge ? minCharge : total;
  }

  Future<void> _submitBooking() async {
    final app = context.read<AppState>();
    if (app.currentUser == null) {
      final ok = await AuthSheet.show(context);
      if (ok != true || !mounted) return;
    }
    setState(() {
      _busyAction = 'booking';
      _statusMsg = null;
    });
    try {
      final booking = await app.api.createBooking({
        'listingId': widget.listing.id,
        'scheduledDate': _dateCtrl.text.trim(),
        if (widget.listing.isRentalOrEvent) 'endDate': _endDateCtrl.text.trim(),
        'scheduledTime': _timeCtrl.text.trim(),
        'parameters': {
          'distanceKm': double.tryParse(_paramDistanceCtrl.text) ?? 5,
          'workers': int.tryParse(_paramWorkersCtrl.text) ?? 1,
          'areaSqm': double.tryParse(_paramAreaCtrl.text) ?? 20,
          'hours': int.tryParse(_paramHoursCtrl.text) ?? 2,
        },
        'paymentMethod': _paymentMethod,
        'notes': _notesCtrl.text.trim(),
      });
      await app.refreshWorkspace();
      if (!mounted) return;
      if (_paymentMethod == 'CHAPA' || _paymentMethod == 'PAYO') {
        await PaymentGatewaySheet.show(
          context,
          gateway: _paymentMethod,
          transactionType: 'BOOKING',
          referenceId: booking.id,
          referenceCode: booking.bookingReference,
          title: widget.listing.title,
          amountEtb: booking.agreedPrice > 0
              ? booking.agreedPrice
              : _estimatedServiceTotal(),
        );
      }
      setState(() => _statusMsg = 'Booked (${booking.bookingReference})');
    } catch (e) {
      setState(() => _statusMsg = e.toString());
    } finally {
      if (mounted) setState(() => _busyAction = null);
    }
  }

  Future<void> _submitJobApplication() async {
    final app = context.read<AppState>();
    if (app.currentUser == null) {
      final ok = await AuthSheet.show(context);
      if (ok != true || !mounted) return;
    }
    if (_appNameCtrl.text.trim().isEmpty ||
        _appPhoneCtrl.text.trim().isEmpty ||
        _appSkillsCtrl.text.trim().isEmpty ||
        _appCoverCtrl.text.trim().isEmpty) {
      setState(() => _statusMsg = app.t('please_complete_required_fields'));
      return;
    }
    setState(() {
      _busyAction = 'job';
      _statusMsg = null;
    });
    try {
      await app.api.applyForJob(widget.listing.id, {
        'applicantName': _appNameCtrl.text.trim(),
        'applicantPhone': _appPhoneCtrl.text.trim(),
        'skills': _appSkillsCtrl.text.trim(),
        'experienceYears': int.tryParse(_appExpCtrl.text) ?? 1,
        'expectedCompensation': double.tryParse(_appPayCtrl.text) ?? 0,
        'coverLetter': _appCoverCtrl.text.trim(),
      });
      await app.refreshWorkspace();
      setState(() => _statusMsg = app.t('application_submitted'));
    } catch (e) {
      setState(() => _statusMsg = e.toString());
    } finally {
      if (mounted) setState(() => _busyAction = null);
    }
  }

  Future<void> _submitReview() async {
    final app = context.read<AppState>();
    if (app.currentUser == null) {
      await AuthSheet.show(context);
      return;
    }
    if (_reviewTxCtrl.text.trim().isEmpty ||
        _reviewCommentCtrl.text.trim().isEmpty) {
      setState(() => _statusMsg = app.t('enter_reference_comment'));
      return;
    }
    setState(() {
      _busyAction = 'review';
      _statusMsg = null;
    });
    try {
      await app.api.createReview({
        'businessId': widget.business.id,
        'listingId': widget.listing.id,
        'transactionRef': _reviewTxCtrl.text.trim(),
        'rating': _reviewRating,
        'comment': _reviewCommentCtrl.text.trim(),
      });
      _reviewCommentCtrl.clear();
      await app.loadCatalog(silent: true);
      setState(() => _statusMsg = app.t('review_published'));
    } catch (e) {
      setState(() => _statusMsg = e.toString());
    } finally {
      if (mounted) setState(() => _busyAction = null);
    }
  }

  Future<void> _openChat() async {
    final app = context.read<AppState>();
    if (app.currentUser == null) {
      final ok = await AuthSheet.show(context);
      if (ok != true || !mounted) return;
    }
    await LiveChatSheet.show(
      context,
      businessId: widget.business.id,
      listingId: widget.listing.id,
      recipientUid: widget.business.ownerUid,
      title: widget.business.businessName,
      subtitle: widget.listing.title,
      defaultAmount: widget.listing.effectivePrice,
      defaultContractType: widget.listing.pricingModel,
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final l = widget.listing;
    final b = widget.business;
    final pol = ListingCommercialPolicy.fromListing(
      listingType: l.listingType,
      metadata: l.metadata,
    );
    final distKm = app.distanceToBusinessKm(b);
    final isFav = app.favoriteIds.contains(l.id);
    final isComparing = app.compareListingIds.contains(l.id);
    final reviews = app.recentReviews
        .where((r) => r.listingId == l.id || r.businessId == b.id)
        .take(5)
        .toList();
    final images = l.galleryImages;
    final introVideoUrl = l.metadata?['introVideoUrl']?.toString();

    return DraggableScrollableSheet(
      initialChildSize: 0.88,
      minChildSize: 0.5,
      maxChildSize: 0.96,
      expand: false,
      builder: (_, scrollCtrl) => Padding(
        padding: EdgeInsets.fromLTRB(
            18, 12, 18, MediaQuery.of(context).viewInsets.bottom + 24),
        child: ListView(
          controller: scrollCtrl,
          children: [
            const NySheetHandle(),
            const SizedBox(height: 14),
            if (images.isNotEmpty) ...[
              Stack(
                children: [
                  SizedBox(
                    height: 220,
                    child: PageView.builder(
                      itemCount: images.length,
                      onPageChanged: (i) => setState(() => _imagePage = i),
                      itemBuilder: (_, i) => SmartImage(
                        source: images[i],
                        width: double.infinity,
                        height: 220,
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                  ),
                  if (images.length > 1)
                    Positioned(
                      bottom: 10,
                      right: 12,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppTheme.primary.withValues(alpha: 0.8),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          '${_imagePage + 1} / ${images.length}',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 14),
            ],
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l.title,
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.3,
                          color: AppTheme.ink,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${b.businessName} · ${b.subCity} · ${distKm.toStringAsFixed(1)} km',
                        style: const TextStyle(
                            fontSize: 13, color: AppTheme.mutedInk),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  onPressed: () {
                    if (app.currentUser == null) {
                      AuthSheet.show(context);
                    } else {
                      app.toggleFavorite(l.id);
                    }
                  },
                  icon: Icon(
                    isFav
                        ? Icons.favorite_rounded
                        : Icons.favorite_border_rounded,
                    color: isFav ? AppTheme.danger : AppTheme.mutedInk,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Text(
                  l.isUnpaid
                      ? app.t('volunteer')
                      : l.isQuoteBased
                          ? app.t('quote')
                          : '${AppConfig.formatEtb(l.effectivePrice)} / ${l.pricingUnit}',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppTheme.primary,
                  ),
                ),
                const SizedBox(width: 10),
                Text(
                  AppTranslations.formatPricingModel(l.pricingModel, app.language),
                  style: const TextStyle(
                    fontSize: 12.5,
                    color: AppTheme.mutedInk,
                  ),
                ),
                const Spacer(),
                if (l.ratingAvg > 0) ...[
                  const Icon(Icons.star_rounded,
                      size: 16, color: AppTheme.starGold),
                  const SizedBox(width: 3),
                  Text(
                    l.ratingAvg.toStringAsFixed(1),
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: AppTheme.ink,
                    ),
                  ),
                ],
                if (b.faydaVerified) ...[
                  const SizedBox(width: 8),
                  const Icon(Icons.verified_rounded,
                      size: 17, color: AppTheme.primary),
                ],
              ],
            ),
            const SizedBox(height: 12),
            Text(
              l.description,
              style: const TextStyle(
                fontSize: 14,
                height: 1.45,
                color: AppTheme.ink,
              ),
            ),
            if (l.isCartPurchaseType || pol.deliveryAvailable) ...[
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppTheme.surfaceBg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      pol.isSellerTax
                          ? app.t('seller_tax_covered')
                          : app.t('vat_checkout').replaceAll('{percent}', '${app.policy.taxRatePercent.round()}'),
                      style: const TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: AppTheme.primary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      pol.deliveryAvailable
                          ? (pol.freeDeliveryMaxKm > 0
                              ? app.t('free_delivery_ready')
                                  .replaceAll('{km}', pol.freeDeliveryMaxKm.toStringAsFixed(1))
                                  .replaceAll('{minutes}', '${pol.estimatedReadyMinutes}')
                              : app.t('standard_delivery_ready')
                                  .replaceAll('{minutes}', '${pol.estimatedReadyMinutes}'))
                          : app.t('self_pickup_only'),
                      style: const TextStyle(
                          fontSize: 12.5, color: AppTheme.mutedInk),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      pol.returnable
                          ? app.t('returns_accepted')
                              .replaceAll('{days}', '${pol.returnWindowDays}')
                              .replaceAll('{percent}', '${pol.returnLossPercent.round()}')
                          : app.t('final_sale'),
                      style: const TextStyle(
                          fontSize: 12.5, color: AppTheme.mutedInk),
                    ),
                  ],
                ),
              ),
            ],
            if (introVideoUrl != null && introVideoUrl.isNotEmpty) ...[
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () => launchUrl(Uri.parse(introVideoUrl),
                    mode: LaunchMode.externalApplication),
                icon: const Icon(Icons.play_circle_outline_rounded),
                label: Text(app.t('watch_intro_video')),
              ),
            ],
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _openChat,
                    icon: const Icon(Icons.chat_bubble_outline_rounded,
                        size: 17),
                    label: Text(app.t('live_chat')),
                  ),
                ),
                const SizedBox(width: 10),
                OutlinedButton(
                  onPressed: () => app.toggleCompare(l.id),
                  child: Text(isComparing ? app.t('comparing') : app.t('add_compare')),
                ),
              ],
            ),
            if (_statusMsg != null) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppTheme.primaryLight,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  _statusMsg!,
                  style: const TextStyle(
                    color: AppTheme.primary,
                    fontWeight: FontWeight.w600,
                    fontSize: 13,
                  ),
                ),
              ),
            ],
            const Divider(height: 28),
            if (l.isCartPurchaseType) ...[
              NyPrimaryButton(
                icon: Icons.add_shopping_cart_rounded,
                label:
                    '${app.t('add_to_cart')} · ${AppConfig.formatEtb(l.effectivePrice)}',
                onPressed: () {
                  app.addToCart(l, b);
                  Navigator.pop(context);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(app.t('item_added_to_cart').replaceAll('{item}', l.title))),
                  );
                },
              ),
            ] else if (l.isJobListing) ...[
              Text(
                app.t('apply'),
                style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: AppTheme.ink),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _appNameCtrl,
                decoration: InputDecoration(labelText: app.t('full_name_required')),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _appPhoneCtrl,
                decoration: InputDecoration(labelText: app.t('phone_number_required')),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _appSkillsCtrl,
                decoration: InputDecoration(labelText: app.t('key_skills')),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _appExpCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          InputDecoration(labelText: app.t('experience_years')),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: _appPayCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          InputDecoration(labelText: app.t('expected_pay')),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _appCoverCtrl,
                maxLines: 3,
                decoration: InputDecoration(labelText: app.t('cover_letter')),
              ),
              const SizedBox(height: 14),
              NyPrimaryButton(
                loading: _busyAction == 'job',
                label: app.t('submit_application'),
                loadingLabel: 'Submitting...',
                onPressed: _busy ? null : _submitJobApplication,
              ),
            ] else if (!l.isJobSeekerAd) ...[
              Text(
                l.isRentalOrEvent ? app.t('reserve_dates') : app.t('book_now'),
                style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: AppTheme.ink),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _dateCtrl,
                      decoration: InputDecoration(
                          labelText: app.t('start_date')),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: l.isRentalOrEvent
                        ? TextField(
                            controller: _endDateCtrl,
                            decoration: InputDecoration(
                                labelText: app.t('end_date')),
                          )
                        : TextField(
                            controller: _timeCtrl,
                            decoration:
                                InputDecoration(labelText: app.t('time')),
                          ),
                  ),
                ],
              ),
              if (l.isCalculatedService) ...[
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _paramDistanceCtrl,
                        keyboardType: TextInputType.number,
                        onChanged: (_) => setState(() {}),
                        decoration:
                            InputDecoration(labelText: app.t('distance_km')),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _paramWorkersCtrl,
                        keyboardType: TextInputType.number,
                        onChanged: (_) => setState(() {}),
                        decoration:
                            InputDecoration(labelText: app.t('workers')),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Estimate: ${AppConfig.formatEtb(_estimatedServiceTotal())}',
                  style: const TextStyle(
                      fontWeight: FontWeight.w700, color: AppTheme.primary),
                ),
              ],
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                value: _paymentMethod,
                decoration: InputDecoration(labelText: app.t('payment_method')),
                items: [
                  DropdownMenuItem(value: 'CHAPA', child: Text('Chapa')),
                  DropdownMenuItem(
                      value: 'PAYO', child: Text('Payo / Bank Transfer')),
                  DropdownMenuItem(value: 'CASH', child: Text(app.t('cash'))),
                ],
                onChanged: (v) => setState(() => _paymentMethod = v ?? 'CHAPA'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _notesCtrl,
                decoration: InputDecoration(labelText: app.t('notes')),
              ),
              const SizedBox(height: 14),
              NyPrimaryButton(
                loading: _busyAction == 'booking',
                label:
                    'Confirm (${AppConfig.formatEtb(_estimatedServiceTotal())})',
                loadingLabel: 'Booking...',
                onPressed: _busy ? null : _submitBooking,
              ),
            ],
            const Divider(height: 28),
            Text(
              'Reviews (${reviews.length})',
              style: const TextStyle(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w700,
                  color: AppTheme.ink),
            ),
            const SizedBox(height: 8),
            if (reviews.isEmpty)
              Text(app.t('no_reviews_yet'),
                  style: TextStyle(fontSize: 13, color: AppTheme.mutedInk))
            else
              ...reviews.map((r) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor: AppTheme.primaryLight,
                      child: Text(
                        '${r.rating}',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.primary,
                        ),
                      ),
                    ),
                    title: Text(r.customerName,
                        style: const TextStyle(
                            fontWeight: FontWeight.w600, fontSize: 13.5)),
                    subtitle: Text(r.comment,
                        style: const TextStyle(
                            fontSize: 12.5, color: AppTheme.mutedInk)),
                  )),
            const SizedBox(height: 10),
            Row(
              children: List.generate(
                5,
                (i) => IconButton(
                  visualDensity: VisualDensity.compact,
                  onPressed: () => setState(() => _reviewRating = i + 1),
                  icon: Icon(
                    i < _reviewRating
                        ? Icons.star_rounded
                        : Icons.star_border_rounded,
                    color: AppTheme.starGold,
                  ),
                ),
              ),
            ),
            TextField(
              controller: _reviewTxCtrl,
              decoration: InputDecoration(
                labelText: app.t('order_booking_reference'),
                isDense: true,
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _reviewCommentCtrl,
              decoration: InputDecoration(
                labelText: app.t('write_review'),
                isDense: true,
              ),
            ),
            const SizedBox(height: 10),
            OutlinedButton(
              onPressed: _busy ? null : _submitReview,
              child: LoadingLabelRow(
                loading: _busyAction == 'review',
                label: app.t('submit_review'),
                loadingLabel: 'Submitting...',
                indicatorColor: AppTheme.primary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
