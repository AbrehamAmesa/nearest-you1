import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../widgets/design_system.dart';
import '../widgets/live_chat_sheet.dart';
import '../widgets/loading_helpers.dart';
import '../widgets/payment_details_sheet.dart';
import '../widgets/payment_gateway_sheet.dart';
import 'auth_sheet.dart';
import 'delivery_screen.dart';

class ActivityScreen extends StatefulWidget {
  const ActivityScreen({super.key});

  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  String? _busyKey;

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    super.dispose();
  }

  Future<void> _refreshAll() async {
    await context.read<AppState>().refreshWorkspace();
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();

    if (app.currentUser == null) {
      return SafeArea(
        child: NyEmptyState(
          icon: Icons.calendar_today_outlined,
          title: app.t('activity_title'),
          subtitle: app.t('activity_sign_in_hint'),
          actionLabel: app.t('sign_in'),
          onAction: () => AuthSheet.show(context),
        ),
      );
    }

    return SafeArea(
      bottom: false,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    app.t('nav_bookings'),
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.4,
                      color: AppTheme.ink,
                    ),
                  ),
                ),
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 36),
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  ),
                  onPressed: () => DeliveryScreen.show(context, initialTab: 0),
                  icon: const Icon(Icons.local_shipping_outlined, size: 16),
                  label: Text(app.t('dispatch'), style: const TextStyle(fontSize: 12.5)),
                ),
              ],
            ),
          ),
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 16),
            decoration: BoxDecoration(
              color: AppTheme.cardBg,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppTheme.border),
            ),
            child: TabBar(
              controller: _tabCtrl,
              dividerColor: Colors.transparent,
              indicatorSize: TabBarIndicatorSize.tab,
              indicator: BoxDecoration(
                color: AppTheme.primary,
                borderRadius: BorderRadius.circular(12),
              ),
              labelColor: Colors.white,
              unselectedLabelColor: AppTheme.mutedInk,
              labelStyle:
                  const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
              tabs: [
                Tab(text: 'Bookings (${app.myBookings.length})'),
                Tab(text: 'Orders (${app.myOrders.length})'),
                Tab(text: 'Deliveries (${app.myDeliveries.length})'),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Expanded(
            child: TabBarView(
              controller: _tabCtrl,
              children: [
                _buildBookingsTab(app),
                _buildOrdersTab(app),
                _buildDeliveriesTab(app),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBookingsTab(AppState app) {
    final bottomPad = app.cartCount > 0 ? 88.0 : 24.0;
    return RefreshIndicator(
      color: AppTheme.primary,
      onRefresh: _refreshAll,
      child: app.workspaceLoading && app.myBookings.isEmpty
          ? const NyCatalogSkeleton()
          : app.myBookings.isEmpty
              ? ListView(
                  children: [
                    NyEmptyState(
                      icon: Icons.event_available_outlined,
                      title: app.t('no_bookings_yet'),
                      subtitle: app.t('activity_empty_bookings'),
                      actionLabel: app.t('explore_services'),
                      onAction: () => app.openExplore(listingType: 'SERVICE'),
                    ),
                  ],
                )
              : ListView.separated(
                  padding: EdgeInsets.fromLTRB(16, 4, 16, bottomPad),
                  itemCount: app.myBookings.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final b = app.myBookings[i];
                    final amount = b.quotedPrice ?? b.agreedPrice;
                    final canPay = b.paymentStatus.toUpperCase() != 'PAID' &&
                        (b.paymentMethod == 'CHAPA' ||
                            b.paymentMethod == 'PAYO');
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    b.bookingReference,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 15,
                                      color: AppTheme.ink,
                                    ),
                                  ),
                                ),
                                NyStatusTag.forStatus(b.bookingStatus),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${b.scheduledDate} · ${b.scheduledTime}',
                              style: const TextStyle(
                                  fontSize: 13, color: AppTheme.mutedInk),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              AppConfig.formatEtb(amount),
                              style: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: AppTheme.primary,
                              ),
                            ),
                            if (b.quotedPrice != null && !b.quoteApproved) ...[
                              const SizedBox(height: 10),
                              NyPrimaryButton(
                                loading: _busyKey == 'quote:${b.id}',
                                label:
                                    'Approve Quote (${AppConfig.formatEtb(b.quotedPrice)})',
                                loadingLabel: 'Approving...',
                                onPressed: () async {
                                  setState(() => _busyKey = 'quote:${b.id}');
                                  try {
                                    await app.api.updateBookingStatus(
                                      b.id,
                                      quoteApproved: true,
                                    );
                                    await app.refreshWorkspace();
                                    if (mounted) {
                                      ScaffoldMessenger.of(context)
                                          .showSnackBar(
                                        SnackBar(
                                            content: Text(app.t('quote_approved'))),
                                      );
                                    }
                                  } catch (e) {
                                    if (mounted) {
                                      ScaffoldMessenger.of(context)
                                          .showSnackBar(
                                        SnackBar(content: Text(e.toString())),
                                      );
                                    }
                                  } finally {
                                    if (mounted) {
                                      setState(() => _busyKey = null);
                                    }
                                  }
                                },
                              ),
                            ],
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                if (canPay)
                                  ElevatedButton(
                                    onPressed: () => PaymentGatewaySheet.show(
                                      context,
                                      gateway: b.paymentMethod,
                                      transactionType: 'BOOKING',
                                      referenceId: b.id,
                                      referenceCode: b.bookingReference,
                                      title: 'Pay ${b.bookingReference}',
                                      amountEtb: amount,
                                    ),
                                    child: Text(app.t('pay_now')),
                                  ),
                                OutlinedButton(
                                  onPressed: () => PaymentDetailsSheet.show(
                                    context,
                                    transactionType: 'BOOKING',
                                    referenceId: b.id,
                                    title: 'Receipt · ${b.bookingReference}',
                                  ),
                                  child: Text(app.t('open_payment_details')),
                                ),
                                OutlinedButton(
                                  onPressed: () => LiveChatSheet.show(
                                    context,
                                    bookingId: b.id,
                                    businessId: b.businessId,
                                    listingId: b.listingId,
                                    title: b.bookingReference,
                                  ),
                                  child: Text(app.t('live_chat')),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
    );
  }

  Widget _buildOrdersTab(AppState app) {
    final bottomPad = app.cartCount > 0 ? 88.0 : 24.0;
    return RefreshIndicator(
      color: AppTheme.primary,
      onRefresh: _refreshAll,
      child: app.workspaceLoading && app.myOrders.isEmpty
          ? const NyCatalogSkeleton()
          : app.myOrders.isEmpty
              ? ListView(
                  children: [
                    NyEmptyState(
                      icon: Icons.shopping_bag_outlined,
                      title: app.t('no_orders_yet'),
                      subtitle: app.t('activity_empty_orders'),
                      actionLabel: app.t('browse_shops'),
                      onAction: () => app.openExplore(listingType: 'PRODUCT'),
                    ),
                  ],
                )
              : ListView.separated(
                  padding: EdgeInsets.fromLTRB(16, 4, 16, bottomPad),
                  itemCount: app.myOrders.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final o = app.myOrders[i];
                    final isUnpaidDigital =
                        o.paymentStatus.toUpperCase() != 'PAID' &&
                            (o.paymentMethod == 'CHAPA' ||
                                o.paymentMethod == 'PAYO');
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    o.orderNumber,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 15,
                                      color: AppTheme.ink,
                                    ),
                                  ),
                                ),
                                NyStatusTag.forStatus(o.orderStatus),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              o.deliveryAddress,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  fontSize: 12.5, color: AppTheme.mutedInk),
                            ),
                            if (o.estimatedDeliveryMinutes != null) ...[
                              const SizedBox(height: 3),
                              Text(
                                'Ready ~${o.estimatedReadyMinutes ?? 15}m · Delivery ~${o.estimatedDeliveryMinutes}m',
                                style: const TextStyle(
                                    fontSize: 12, color: AppTheme.primary),
                              ),
                            ],
                            const SizedBox(height: 6),
                            Text(
                              '${AppConfig.formatEtb(o.totalAmount)} · ${o.paymentMethod} (${o.paymentStatus})',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                                color: AppTheme.primary,
                              ),
                            ),
                            _buildOrderGroupBanner(app, o),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                if (isUnpaidDigital)
                                  ElevatedButton(
                                    onPressed: () => PaymentGatewaySheet.show(
                                      context,
                                      gateway: o.paymentMethod,
                                      transactionType: 'ORDER',
                                      referenceId: o.id,
                                      referenceCode: o.orderNumber,
                                      title: 'Pay ${o.orderNumber}',
                                      amountEtb: o.totalAmount,
                                    ),
                                    child: Text(app.t('pay_now')),
                                  ),
                                OutlinedButton(
                                  onPressed: () => PaymentDetailsSheet.show(
                                    context,
                                    transactionType: 'ORDER',
                                    referenceId: o.id,
                                    title: 'Receipt · ${o.orderNumber}',
                                  ),
                                  child: Text(app.t('open_payment_details')),
                                ),
                                OutlinedButton(
                                  onPressed: () => LiveChatSheet.show(
                                    context,
                                    orderId: o.id,
                                    businessId: o.businessId,
                                    title: o.orderNumber,
                                  ),
                                  child: Text(app.t('live_chat')),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
    );
  }

  Widget _buildDeliveriesTab(AppState app) {
    final bottomPad = app.cartCount > 0 ? 88.0 : 24.0;
    return RefreshIndicator(
      color: AppTheme.primary,
      onRefresh: _refreshAll,
      child: app.workspaceLoading && app.myDeliveries.isEmpty
          ? const NyCatalogSkeleton()
          : app.myDeliveries.isEmpty
              ? ListView(
                  children: [
                    NyEmptyState(
                      icon: Icons.local_shipping_outlined,
                      title: app.t('no_deliveries_yet'),
                      subtitle: app.t('activity_empty_deliveries'),
                      actionLabel: app.t('request_delivery'),
                      onAction: () =>
                          DeliveryScreen.show(context, initialTab: 0),
                    ),
                  ],
                )
              : ListView.separated(
                  padding: EdgeInsets.fromLTRB(16, 4, 16, bottomPad),
                  itemCount: app.myDeliveries.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    final d = app.myDeliveries[i];
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    d.trackingCode,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 15,
                                      color: AppTheme.ink,
                                    ),
                                  ),
                                ),
                                NyStatusTag.forStatus(d.status),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${d.pickupLocation} → ${d.destinationLocation}',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  fontSize: 12.5, color: AppTheme.mutedInk),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${AppConfig.formatEtb(d.totalFee)} · Escrow ${d.escrowStatus ?? 'ACTIVE'}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                color: AppTheme.primary,
                                fontSize: 14,
                              ),
                            ),
                            if (d.pickupOtp != null || d.deliveryOtp != null) ...[
                              const SizedBox(height: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 10, vertical: 8),
                                decoration: BoxDecoration(
                                  color: AppTheme.champagneLight,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Wrap(
                                  spacing: 14,
                                  children: [
                                    if (d.pickupOtp != null)
                                      Text(
                                        app.t('pickup_otp').replaceAll('{code}', d.pickupOtp!),
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 12.5,
                                          color: AppTheme.primary,
                                        ),
                                      ),
                                    if (d.deliveryOtp != null)
                                      Text(
                                        app.t('delivery_otp').replaceAll('{code}', d.deliveryOtp!),
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 12.5,
                                          color: AppTheme.primary,
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ],
                            _buildDeliveryGroupBanner(app, d),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                ElevatedButton(
                                  onPressed: () => DeliveryScreen.show(
                                    context,
                                    initialTab: 1,
                                    trackingCode: d.trackingCode,
                                  ),
                                  child: Text(app.t('track_live')),
                                ),
                                OutlinedButton(
                                  onPressed: () => PaymentDetailsSheet.show(
                                    context,
                                    transactionType: d.requestType,
                                    referenceId: d.id,
                                    title: 'Receipt · ${d.trackingCode}',
                                    preloadedSummary: d.paymentDetails,
                                  ),
                                  child: Text(app.t('open_payment_details')),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
    );
  }

  Widget _buildOrderGroupBanner(AppState app, OrderRecord o) {
    DeliveryGroupRecord? grp;
    DeliveryGroupStopRecord? stop;
    for (final g in app.myDeliveryGroups) {
      if (g.id == o.deliveryGroupId || g.stops.any((s) => s.orderId == o.id)) {
        grp = g;
        for (final s in g.stops) {
          if (s.orderId == o.id) {
            stop = s;
            break;
          }
        }
        break;
      }
    }
    if (o.deliveryMode != 'GROUP' && grp == null) {
      return const SizedBox.shrink();
    }
    final orig =
        stop?.originalDeliveryFee ?? o.originalDeliveryFee ?? o.deliveryFee;
    final shared =
        stop?.sharedDeliveryFee ?? o.sharedDeliveryFee ?? o.deliveryFee;
    final saved = stop?.savingsEtb ??
        o.deliverySavings ??
        (orig > shared ? orig - shared : 0.0);
    return _groupBannerContainer(
      groupCode: grp?.groupCode ?? '#${o.deliveryGroupId ?? ''}',
      roadName: grp?.roadName ?? o.roadName ?? app.t('shared_route'),
      origFee: orig,
      sharedFee: shared,
      savedFee: saved,
    );
  }

  Widget _buildDeliveryGroupBanner(AppState app, DeliveryRecord d) {
    DeliveryGroupRecord? grp;
    DeliveryGroupStopRecord? stop;
    for (final g in app.myDeliveryGroups) {
      if (g.id == d.deliveryGroupId ||
          g.stops.any((s) => s.deliveryRequestId == d.id)) {
        grp = g;
        for (final s in g.stops) {
          if (s.deliveryRequestId == d.id) {
            stop = s;
            break;
          }
        }
        break;
      }
    }
    if (d.deliveryMode != 'GROUP' && grp == null) {
      return const SizedBox.shrink();
    }
    final orig =
        stop?.originalDeliveryFee ?? d.originalDeliveryFee ?? d.totalFee;
    final shared = stop?.sharedDeliveryFee ?? d.sharedDeliveryFee ?? d.totalFee;
    final saved = stop?.savingsEtb ??
        d.deliverySavings ??
        (orig > shared ? orig - shared : 0.0);
    return _groupBannerContainer(
      groupCode: grp?.groupCode ?? '#${d.deliveryGroupId ?? ''}',
      roadName: grp?.roadName ?? d.roadName ?? app.t('shared_route'),
      origFee: orig,
      sharedFee: shared,
      savedFee: saved,
    );
  }

  Widget _groupBannerContainer({
    required String groupCode,
    required String roadName,
    required double origFee,
    required double sharedFee,
    required double savedFee,
  }) {
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppTheme.primaryLight.withValues(alpha: 0.45),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          const Icon(Icons.route_rounded, size: 16, color: AppTheme.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Group $groupCode · $roadName',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: AppTheme.ink),
            ),
          ),
          Text(
            'Saved ${AppConfig.formatEtb(savedFee)}',
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: AppTheme.primary,
            ),
          ),
        ],
      ),
    );
  }
}
