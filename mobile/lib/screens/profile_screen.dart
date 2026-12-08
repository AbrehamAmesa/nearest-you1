import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/config/app_config.dart';
import '../core/i18n/app_translations.dart';
import '../core/models/models.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../widgets/design_system.dart';
import '../widgets/live_chat_sheet.dart';
import '../widgets/payment_details_sheet.dart';
import 'account_sheet.dart';
import 'auth_sheet.dart';
import 'business_screen.dart';
import 'delivery_screen.dart';
import 'job_seeker_advertise_sheet.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  void _openMessagesSheet(BuildContext context, AppState app) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.cardBg,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => DraggableScrollableSheet(
        initialChildSize: 0.7,
        minChildSize: 0.45,
        maxChildSize: 0.92,
        expand: false,
        builder: (ctx, scrollCtrl) {
          final live = ctx.watch<AppState>();
          return Padding(
            padding: const EdgeInsets.fromLTRB(18, 12, 18, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const NySheetHandle(),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Messages (${live.chatThreads.length})',
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.ink,
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => live.refreshChatThreads(),
                      icon: const Icon(Icons.refresh_rounded),
                    ),
                  ],
                ),
                const Divider(),
                Expanded(
                  child: live.chatThreads.isEmpty
                      ? const NyEmptyState(
                          icon: Icons.chat_bubble_outline_rounded,
                          title: 'No conversations yet',
                          subtitle: 'Messages with shops and providers appear here.',
                        )
                      : ListView.separated(
                          controller: scrollCtrl,
                          padding: const EdgeInsets.only(top: 6),
                          itemCount: live.chatThreads.length,
                          separatorBuilder: (_, __) =>
                              const SizedBox(height: 8),
                          itemBuilder: (_, i) {
                            final th = live.chatThreads[i];
                            return Card(
                              child: ListTile(
                                onTap: () {
                                  Navigator.pop(ctx);
                                  LiveChatSheet.show(
                                    context,
                                    threadKey: th.threadKey,
                                    businessId: th.businessId,
                                    listingId: th.listingId,
                                    orderId: th.orderId,
                                    bookingId: th.bookingId,
                                    recipientUid: th.otherPartyUid,
                                    title: th.otherPartyName ?? th.businessName,
                                    subtitle: th.listingTitle ?? th.orderNumber,
                                  );
                                },
                                leading: CircleAvatar(
                                  backgroundColor: AppTheme.primaryLight,
                                  child: const Icon(Icons.forum_outlined,
                                      color: AppTheme.primary, size: 20),
                                ),
                                title: Text(
                                  th.otherPartyName ?? th.businessName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w600,
                                      color: AppTheme.ink),
                                ),
                                subtitle: Text(
                                  th.lastMessage.isVoice
                                      ? 'Voice message'
                                      : th.lastMessage.body,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontSize: 12, color: AppTheme.mutedInk),
                                ),
                                trailing: const Icon(
                                    Icons.chevron_right_rounded,
                                    color: AppTheme.mutedInk),
                              ),
                            );
                          },
                        ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  void _openPaymentsSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.cardBg,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => const _PaymentHistorySheet(),
    );
  }

  void _openLanguageSheet(BuildContext context, AppState app) {
    showModalBottomSheet(
      context: context,
      backgroundColor: AppTheme.cardBg,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const NySheetHandle(),
              const SizedBox(height: 14),
              const Text(
                'Language',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: AppTheme.ink,
                ),
              ),
              const SizedBox(height: 10),
              ...AppLanguage.values.map(
                (lang) => ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(
                    AppTranslations.languageLabels[lang]!,
                    style: const TextStyle(
                        fontWeight: FontWeight.w600, color: AppTheme.ink),
                  ),
                  trailing: app.language == lang
                      ? const Icon(Icons.check_rounded, color: AppTheme.primary)
                      : null,
                  onTap: () {
                    app.setLanguage(lang);
                    Navigator.pop(ctx);
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final user = app.currentUser;
    final bottomPad = app.cartCount > 0 ? 88.0 : 28.0;

    return SafeArea(
      bottom: false,
      child: ListView(
        padding: EdgeInsets.fromLTRB(16, 12, 16, bottomPad),
        children: [
          Text(
            app.t('nav_profile'),
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.4,
              color: AppTheme.ink,
            ),
          ),
          const SizedBox(height: 14),

          // Identity Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: user == null
                  ? Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Sign in to Nearest You',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: AppTheme.ink,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Manage bookings, orders, messages, and provider tools.',
                          style: TextStyle(
                              fontSize: 13, color: AppTheme.mutedInk),
                        ),
                        const SizedBox(height: 14),
                        NyPrimaryButton(
                          label: app.t('sign_in'),
                          onPressed: () => AuthSheet.show(context),
                        ),
                      ],
                    )
                  : Row(
                      children: [
                        CircleAvatar(
                          radius: 26,
                          backgroundColor: AppTheme.primary,
                          child: Text(
                            user.fullName.isNotEmpty
                                ? user.fullName[0].toUpperCase()
                                : 'U',
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.champagne,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user.fullName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                  color: AppTheme.ink,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                user.email,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: AppTheme.mutedInk,
                                ),
                              ),
                              if (user.isVerifiedProvider) ...[
                                const SizedBox(height: 6),
                                const NyStatusTag(label: 'Verified Provider'),
                              ],
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => AccountSheet.show(context),
                          icon: const Icon(Icons.edit_outlined,
                              color: AppTheme.primary),
                        ),
                      ],
                    ),
            ),
          ),

          const SizedBox(height: 18),
          _sectionTitle('Activity'),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                _menuRow(
                  icon: Icons.chat_bubble_outline_rounded,
                  title: 'Messages',
                  trailingText: user != null && app.chatThreads.isNotEmpty
                      ? '${app.chatThreads.length}'
                      : null,
                  onTap: () {
                    if (user == null) {
                      AuthSheet.show(context);
                    } else {
                      _openMessagesSheet(context, app);
                    }
                  },
                ),
                const Divider(indent: 52),
                _menuRow(
                  icon: Icons.receipt_long_outlined,
                  title: 'Payment Receipts',
                  onTap: () {
                    if (user == null) {
                      AuthSheet.show(context);
                    } else {
                      _openPaymentsSheet(context);
                    }
                  },
                ),
                const Divider(indent: 52),
                _menuRow(
                  icon: Icons.local_shipping_outlined,
                  title: app.t('delivery_title'),
                  onTap: () => DeliveryScreen.show(context),
                ),
              ],
            ),
          ),

          const SizedBox(height: 18),
          _sectionTitle('Provider & Work'),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                _menuRow(
                  icon: Icons.storefront_outlined,
                  title: app.t('business_title'),
                  onTap: () => BusinessScreen.show(context),
                ),
                const Divider(indent: 52),
                _menuRow(
                  icon: Icons.badge_outlined,
                  title: app.t('advertise_self'),
                  onTap: () => JobSeekerAdvertiseSheet.show(context),
                ),
                if (user != null) ...[
                  const Divider(indent: 52),
                  _menuRow(
                    icon: Icons.account_balance_outlined,
                    title: 'Account & Payouts',
                    onTap: () => AccountSheet.show(context),
                  ),
                ],
              ],
            ),
          ),

          const SizedBox(height: 18),
          _sectionTitle('Settings'),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                _menuRow(
                  icon: Icons.translate_rounded,
                  title: 'Language',
                  trailingText: AppTranslations.languageLabels[app.language],
                  onTap: () => _openLanguageSheet(context, app),
                ),
                if (user != null) ...[
                  const Divider(indent: 52),
                  _menuRow(
                    icon: Icons.logout_rounded,
                    title: 'Sign Out',
                    isDanger: true,
                    onTap: () => app.signOut(),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _sectionTitle(String title) {
    return Text(
      title,
      style: const TextStyle(
        fontSize: 12.5,
        fontWeight: FontWeight.w700,
        color: AppTheme.mutedInk,
      ),
    );
  }

  Widget _menuRow({
    required IconData icon,
    required String title,
    String? trailingText,
    bool isDanger = false,
    required VoidCallback onTap,
  }) {
    final fg = isDanger ? AppTheme.danger : AppTheme.ink;
    return ListTile(
      onTap: onTap,
      leading: Icon(icon, color: isDanger ? AppTheme.danger : AppTheme.primary, size: 22),
      title: Text(
        title,
        style: TextStyle(
          fontSize: 14.5,
          fontWeight: FontWeight.w600,
          color: fg,
        ),
      ),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (trailingText != null)
            Padding(
              padding: const EdgeInsets.only(right: 4),
              child: Text(
                trailingText,
                style: const TextStyle(fontSize: 12.5, color: AppTheme.mutedInk),
              ),
            ),
          const Icon(Icons.chevron_right_rounded,
              size: 20, color: AppTheme.mutedInk),
        ],
      ),
    );
  }
}

class _PaymentHistorySheet extends StatefulWidget {
  const _PaymentHistorySheet();

  @override
  State<_PaymentHistorySheet> createState() => _PaymentHistorySheetState();
}

class _PaymentHistorySheetState extends State<_PaymentHistorySheet> {
  bool _loading = true;
  String? _error;
  List<PaymentTransactionRecord> _items = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await context.read<AppState>().api.getMyPayments();
      if (mounted) {
        setState(() {
          _items = list;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      initialChildSize: 0.7,
      minChildSize: 0.45,
      maxChildSize: 0.92,
      expand: false,
      builder: (_, scrollCtrl) => Padding(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const NySheetHandle(),
            const SizedBox(height: 14),
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Payment Receipts',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: AppTheme.ink,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: _load,
                  icon: const Icon(Icons.refresh_rounded),
                ),
              ],
            ),
            const Divider(),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null
                      ? NyErrorState(message: _error!, onRetry: _load)
                      : _items.isEmpty
                          ? const NyEmptyState(
                              icon: Icons.receipt_long_outlined,
                              title: 'No payments yet',
                              subtitle: 'Completed payments will appear here.',
                            )
                          : ListView.separated(
                              controller: scrollCtrl,
                              padding: const EdgeInsets.only(top: 6),
                              itemCount: _items.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (_, i) {
                                final tx = _items[i];
                                return Card(
                                  child: ListTile(
                                    onTap: () => PaymentDetailsSheet.show(
                                      context,
                                      preloadedTx: tx,
                                      title: 'Receipt · ${tx.referenceCode}',
                                    ),
                                    leading: CircleAvatar(
                                      backgroundColor: AppTheme.primaryLight,
                                      child: Icon(
                                        tx.isPaid
                                            ? Icons.check_rounded
                                            : Icons.schedule_rounded,
                                        color: AppTheme.primary,
                                        size: 20,
                                      ),
                                    ),
                                    title: Text(
                                      '${tx.referenceCode} · ${tx.gateway}',
                                      style: const TextStyle(
                                          fontWeight: FontWeight.w600,
                                          color: AppTheme.ink),
                                    ),
                                    subtitle: Text(
                                      tx.status,
                                      style: const TextStyle(
                                          fontSize: 12,
                                          color: AppTheme.mutedInk),
                                    ),
                                    trailing: Text(
                                      AppConfig.formatEtb(tx.grossAmount),
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        color: AppTheme.primary,
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
            ),
          ],
        ),
      ),
    );
  }
}
