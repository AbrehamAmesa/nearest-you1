import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../widgets/live_chat_sheet.dart';
import 'activity_screen.dart';
import 'cart_sheet.dart';
import 'delivery_screen.dart';
import 'discover_screen.dart';
import 'favorites_screen.dart';
import 'home_screen.dart';
import 'profile_screen.dart';

class HomeShell extends StatelessWidget {
  const HomeShell({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();

    // Handle deep navigation triggers from notifications cleanly from any tab
    if (app.pendingOpenThreadKey != null && app.currentUser != null) {
      final tk = app.pendingOpenThreadKey!;
      app.consumeNotificationNavigation();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (context.mounted) {
          LiveChatSheet.show(context, threadKey: tk, title: 'Live Chat');
        }
      });
    } else if (app.pendingTrackCode != null) {
      final code = app.pendingTrackCode!;
      app.consumeNotificationNavigation();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (context.mounted) {
          DeliveryScreen.show(context, initialTab: 1, trackingCode: code);
        }
      });
    }

    const screens = [
      HomeScreen(),
      DiscoverScreen(),
      ActivityScreen(),
      FavoritesScreen(),
      ProfileScreen(),
    ];

    return Scaffold(
      body: Stack(
        children: [
          IndexedStack(
            index: app.activeTabIndex.clamp(0, 4),
            children: screens,
          ),
          if (app.cartCount > 0)
            Positioned(
              left: 16,
              right: 16,
              bottom: 12,
              child: Material(
                elevation: 4,
                shadowColor: AppTheme.primary.withValues(alpha: 0.25),
                borderRadius: BorderRadius.circular(16),
                color: AppTheme.primary,
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () => CartSheet.show(context),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 16, vertical: 13),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 9, vertical: 4),
                          decoration: BoxDecoration(
                            color: AppTheme.champagne,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            '${app.cartCount}',
                            style: const TextStyle(
                              color: AppTheme.primary,
                              fontWeight: FontWeight.w800,
                              fontSize: 12.5,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Text(
                            'View Cart',
                            style: TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                              fontSize: 14,
                            ),
                          ),
                        ),
                        const Icon(
                          Icons.arrow_forward_rounded,
                          color: AppTheme.champagne,
                          size: 20,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: AppTheme.border)),
        ),
        child: NavigationBar(
          selectedIndex: app.activeTabIndex.clamp(0, 4),
          onDestinationSelected: app.setTabIndex,
          destinations: [
            NavigationDestination(
              icon: const Icon(Icons.home_outlined),
              selectedIcon: const Icon(Icons.home_rounded),
              label: app.t('nav_home'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.explore_outlined),
              selectedIcon: const Icon(Icons.explore_rounded),
              label: app.t('nav_explore'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.calendar_today_outlined),
              selectedIcon: const Icon(Icons.calendar_today_rounded),
              label: app.t('nav_bookings'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.favorite_outline_rounded),
              selectedIcon: const Icon(Icons.favorite_rounded),
              label: app.t('nav_favorites'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.person_outline_rounded),
              selectedIcon: const Icon(Icons.person_rounded),
              label: app.t('nav_profile'),
            ),
          ],
        ),
      ),
    );
  }
}
