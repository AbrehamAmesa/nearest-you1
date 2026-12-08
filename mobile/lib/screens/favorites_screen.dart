import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../widgets/design_system.dart';
import 'auth_sheet.dart';
import 'listing_detail_sheet.dart';

class FavoritesScreen extends StatelessWidget {
  const FavoritesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final favs = app.favoriteListings;
    final bottomPad = app.cartCount > 0 ? 88.0 : 24.0;

    return SafeArea(
      bottom: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
            child: Text(
              app.t('nav_favorites'),
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.4,
                color: AppTheme.ink,
              ),
            ),
          ),
          Expanded(
            child: app.currentUser == null
                ? NyEmptyState(
                    icon: Icons.favorite_outline_rounded,
                    title: 'Save your favorites',
                    subtitle: 'Sign in to keep track of shops and services.',
                    actionLabel: app.t('sign_in'),
                    onAction: () => AuthSheet.show(context),
                  )
                : favs.isEmpty
                    ? NyEmptyState(
                        icon: Icons.favorite_border_rounded,
                        title: 'No favorites yet',
                        subtitle:
                            'Tap the heart icon on any listing to save it.',
                        actionLabel: 'Explore Nearby',
                        onAction: () => app.openExplore(),
                      )
                    : RefreshIndicator(
                        color: AppTheme.primary,
                        onRefresh: () => app.refreshWorkspace(),
                        child: ListView.separated(
                          padding: EdgeInsets.fromLTRB(16, 4, 16, bottomPad),
                          itemCount: favs.length,
                          separatorBuilder: (_, __) =>
                              const SizedBox(height: 12),
                          itemBuilder: (_, i) {
                            final l = favs[i];
                            final b = app.businessById(l.businessId);
                            final dist =
                                b != null ? app.distanceToBusinessKm(b) : null;
                            return NyListingCard(
                              listing: l,
                              business: b,
                              distanceKm: dist,
                              isFavorite: true,
                              onToggleFavorite: () => app.toggleFavorite(l.id),
                              onTap: b == null
                                  ? () {}
                                  : () => ListingDetailSheet.show(
                                        context,
                                        listing: l,
                                        business: b,
                                      ),
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }
}
