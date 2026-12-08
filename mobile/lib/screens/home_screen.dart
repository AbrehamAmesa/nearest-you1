import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/models/models.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../widgets/design_system.dart';
import '../widgets/notifications_sheet.dart';
import 'auth_sheet.dart';
import 'cart_sheet.dart';
import 'delivery_screen.dart';
import 'image_search_sheet.dart';
import 'listing_detail_sheet.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final bottomPad = app.cartCount > 0 ? 88.0 : 24.0;

    // Sort nearby active listings by distance
    final nearbyPairs =
        <({Listing listing, Business business, double distanceKm})>[];
    for (final l in app.listings) {
      if (l.status.toUpperCase() != 'ACTIVE') continue;
      final b = app.businessById(l.businessId);
      if (b == null) continue;
      nearbyPairs.add((
        listing: l,
        business: b,
        distanceKm: app.distanceToBusinessKm(b),
      ));
    }
    nearbyPairs.sort((a, b) => a.distanceKm.compareTo(b.distanceKm));

    final recommended = app.recommendations.isNotEmpty
        ? app.recommendations
        : nearbyPairs
            .where((p) => p.listing.ratingAvg >= 4.0 || p.business.isFeatured)
            .take(8)
            .map((p) => RecommendedItem(
                  listing: p.listing,
                  business: p.business,
                  distanceKm: p.distanceKm,
                  effectivePrice: p.listing.effectivePrice,
                ))
            .toList();

    final recentlyViewed = app.recentlyViewedListings;

    return SafeArea(
      bottom: false,
      child: RefreshIndicator(
        color: AppTheme.primary,
        onRefresh: () => app.loadCatalog(silent: false),
        child: CustomScrollView(
          slivers: [
            // Minimal Header: Brand Logo + Location Selector + Notification Icon + Cart
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 12, 8),
                child: Row(
                  children: [
                    const NyBrandMark(size: 32, showWordmark: true),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerRight,
                        child: NyLocationSelector(),
                      ),
                    ),
                    IconButton(
                      tooltip: app.t('notifications'),
                      onPressed: () {
                        if (app.currentUser == null) {
                          AuthSheet.show(context);
                        } else {
                          NotificationsSheet.show(context);
                        }
                      },
                      icon: Badge(
                        isLabelVisible: app.pendingNotifications.isNotEmpty,
                        label: Text('${app.pendingNotifications.length}'),
                        backgroundColor: AppTheme.primary,
                        textColor: AppTheme.champagne,
                        child: const Icon(
                          Icons.notifications_none_rounded,
                          color: AppTheme.ink,
                        ),
                      ),
                    ),
                    if (app.cartCount > 0)
                      IconButton(
                        tooltip: app.t('cart'),
                        onPressed: () => CartSheet.show(context),
                        icon: Badge(
                          label: Text('${app.cartCount}'),
                          backgroundColor: AppTheme.primary,
                          textColor: AppTheme.champagne,
                          child: const Icon(
                            Icons.shopping_bag_outlined,
                            color: AppTheme.ink,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),

            // Search Bar
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                child: NySearchBar(
                  hintText: app.t('search_hint'),
                  readOnly: true,
                  onTap: () => app.openExplore(),
                  onImageSearch: () => ImageSearchSheet.show(context),
                ),
              ),
            ),

            // Service Categories Horizontal Strip
            SliverToBoxAdapter(
              child: SizedBox(
                height: 86,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  children: [
                    NyCategoryTile(
                      icon: Icons.storefront_outlined,
                      label: app.t('cat_shops'),
                      onTap: () => app.openExplore(listingType: 'PRODUCT'),
                    ),
                    const SizedBox(width: 10),
                    NyCategoryTile(
                      icon: Icons.restaurant_outlined,
                      label: app.t('cat_restaurants'),
                      onTap: () => app.openExplore(listingType: 'FOOD'),
                    ),
                    const SizedBox(width: 10),
                    NyCategoryTile(
                      icon: Icons.handyman_outlined,
                      label: app.t('cat_services'),
                      onTap: () => app.openExplore(listingType: 'SERVICE'),
                    ),
                    const SizedBox(width: 10),
                    NyCategoryTile(
                      icon: Icons.weekend_outlined,
                      label: app.t('cat_rentals'),
                      onTap: () => app.openExplore(listingType: 'RENTAL'),
                    ),
                    const SizedBox(width: 10),
                    NyCategoryTile(
                      icon: Icons.engineering_outlined,
                      label: app.t('cat_humanpower'),
                      onTap: () => app.openExplore(listingType: 'JOB_SEEKER'),
                    ),
                    const SizedBox(width: 10),
                    NyCategoryTile(
                      icon: Icons.local_shipping_outlined,
                      label: app.t('cat_delivery'),
                      onTap: () => DeliveryScreen.show(context, initialTab: 0),
                    ),
                  ],
                ),
              ),
            ),

            if (app.catalogLoading && app.listings.isEmpty)
              const SliverFillRemaining(
                child: NyCatalogSkeleton(),
              )
            else if (app.catalogError != null && app.listings.isEmpty)
              SliverFillRemaining(
                child: NyErrorState(
                  message: app.catalogError!,
                  onRetry: () => app.loadCatalog(silent: false),
                ),
              )
            else ...[
              // Nearby Listings
              if (nearbyPairs.isNotEmpty) ...[
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
                    child: NySectionHeader(
                      title: app.t('nearby_title'),
                      actionLabel: 'See all',
                      onAction: () => app.openExplore(),
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: SizedBox(
                    height: 220,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      itemCount: nearbyPairs.take(10).length,
                      separatorBuilder: (_, __) => const SizedBox(width: 12),
                      itemBuilder: (_, i) {
                        final p = nearbyPairs[i];
                        return NyListingCard(
                          width: 204,
                          listing: p.listing,
                          business: p.business,
                          distanceKm: p.distanceKm,
                          isFavorite: app.favoriteIds.contains(p.listing.id),
                          onToggleFavorite: () {
                            if (app.currentUser == null) {
                              AuthSheet.show(context);
                            } else {
                              app.toggleFavorite(p.listing.id);
                            }
                          },
                          onTap: () => ListingDetailSheet.show(
                            context,
                            listing: p.listing,
                            business: p.business,
                          ),
                        );
                      },
                    ),
                  ),
                ),
              ],

              // Recommended Shops & Services
              if (recommended.isNotEmpty) ...[
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 22, 16, 10),
                    child: NySectionHeader(
                      title: app.t('recommended_title'),
                      actionLabel: 'Explore',
                      onAction: () => app.openExplore(),
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: SizedBox(
                    height: 220,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      itemCount: recommended.take(10).length,
                      separatorBuilder: (_, __) => const SizedBox(width: 12),
                      itemBuilder: (_, i) {
                        final r = recommended[i];
                        final dist = r.distanceKm ??
                            app.distanceToBusinessKm(r.business);
                        return NyListingCard(
                          width: 204,
                          listing: r.listing,
                          business: r.business,
                          distanceKm: dist,
                          isFavorite: app.favoriteIds.contains(r.listing.id),
                          onToggleFavorite: () {
                            if (app.currentUser == null) {
                              AuthSheet.show(context);
                            } else {
                              app.toggleFavorite(r.listing.id);
                            }
                          },
                          onTap: () => ListingDetailSheet.show(
                            context,
                            listing: r.listing,
                            business: r.business,
                          ),
                        );
                      },
                    ),
                  ),
                ),
              ],

              // Recently Viewed
              if (recentlyViewed.isNotEmpty) ...[
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 22, 16, 10),
                    child: NySectionHeader(title: app.t('recently_viewed')),
                  ),
                ),
                SliverToBoxAdapter(
                  child: SizedBox(
                    height: 220,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      itemCount: recentlyViewed.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 12),
                      itemBuilder: (_, i) {
                        final l = recentlyViewed[i];
                        final b = app.businessById(l.businessId);
                        final dist =
                            b != null ? app.distanceToBusinessKm(b) : null;
                        return NyListingCard(
                          width: 204,
                          listing: l,
                          business: b,
                          distanceKm: dist,
                          isFavorite: app.favoriteIds.contains(l.id),
                          onToggleFavorite: () {
                            if (app.currentUser == null) {
                              AuthSheet.show(context);
                            } else {
                              app.toggleFavorite(l.id);
                            }
                          },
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

              // Clean Marketplace Feed (Popular nearby items)
              if (nearbyPairs.isNotEmpty) ...[
                const SliverToBoxAdapter(
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(16, 22, 16, 10),
                    child: NySectionHeader(title: 'Around You'),
                  ),
                ),
                SliverPadding(
                  padding: EdgeInsets.fromLTRB(16, 0, 16, bottomPad),
                  sliver: SliverList.separated(
                    itemCount: nearbyPairs.take(8).length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (_, i) {
                      final p = nearbyPairs[i];
                      return NyListingCard(
                        listing: p.listing,
                        business: p.business,
                        distanceKm: p.distanceKm,
                        isFavorite: app.favoriteIds.contains(p.listing.id),
                        onToggleFavorite: () {
                          if (app.currentUser == null) {
                            AuthSheet.show(context);
                          } else {
                            app.toggleFavorite(p.listing.id);
                          }
                        },
                        onTap: () => ListingDetailSheet.show(
                          context,
                          listing: p.listing,
                          business: p.business,
                        ),
                      );
                    },
                  ),
                ),
              ] else
                SliverToBoxAdapter(child: SizedBox(height: bottomPad)),
            ],
          ],
        ),
      ),
    );
  }
}
