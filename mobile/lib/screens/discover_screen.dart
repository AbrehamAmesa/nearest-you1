import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:provider/provider.dart';
import '../core/models/models.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/listing_policy.dart';
import '../widgets/design_system.dart';
import 'auth_sheet.dart';
import 'compare_sheet.dart';
import 'image_search_sheet.dart';
import 'listing_detail_sheet.dart';

class DiscoverScreen extends StatefulWidget {
  const DiscoverScreen({super.key});

  @override
  State<DiscoverScreen> createState() => _DiscoverScreenState();
}

class _DiscoverScreenState extends State<DiscoverScreen> {
  final _searchCtrl = TextEditingController();
  Timer? _searchDebounce;
  String _debouncedQuery = '';
  int? _selectedCategoryId;
  bool _showMap = false;
  String _sortBy = 'NEAREST'; // NEAREST | PRICE_ASC | PRICE_DESC | RATING
  double? _radiusKm;
  String _listingTypeFilter = 'ALL';
  bool _faydaOnly = false;
  bool _deliveryOnly = false;
  bool _searchingServer = false;
  List<RecommendedItem>? _serverResults;
  int _lastExploreSignal = -1;

  static const _suggestions = [
    'Coffee',
    'Plumber',
    'Electrician',
    'Restaurant',
    'Car Rental',
    'Cleaning',
  ];

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  void _syncPendingExplore(AppState app) {
    if (app.exploreNavSignal == _lastExploreSignal) return;
    _lastExploreSignal = app.exploreNavSignal;

    final pendingQ = app.explorePendingQuery;
    final pendingType = app.explorePendingListingType;
    final pendingCat = app.explorePendingCategoryId;
    app.consumeExploreFilters();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      setState(() {
        if (pendingQ != null) {
          _searchCtrl.text = pendingQ;
          _debouncedQuery = pendingQ.trim().toLowerCase();
        }
        _listingTypeFilter = pendingType ?? 'ALL';
        _selectedCategoryId = pendingCat;
      });
      _runServerSearch();
    });
  }

  void _onSearchChanged(String val) {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 280), () {
      if (!mounted) return;
      setState(() => _debouncedQuery = val.trim().toLowerCase());
      _runServerSearch();
    });
    setState(() {});
  }

  Future<void> _runServerSearch() async {
    final app = context.read<AppState>();
    final hasCriteria = _debouncedQuery.isNotEmpty ||
        _selectedCategoryId != null ||
        _listingTypeFilter != 'ALL' ||
        _radiusKm != null ||
        _faydaOnly ||
        _sortBy != 'NEAREST';

    if (!hasCriteria) {
      if (_serverResults != null && mounted) {
        setState(() => _serverResults = null);
      }
      return;
    }

    setState(() => _searchingServer = true);
    try {
      final results = await app.api.searchListings(
        q: _debouncedQuery.isEmpty ? null : _debouncedQuery,
        categoryId: _selectedCategoryId,
        listingType: _listingTypeFilter == 'ALL' ? null : _listingTypeFilter,
        lat: app.userLat,
        lng: app.userLng,
        radiusKm: _radiusKm,
        verifiedOnly: _faydaOnly ? true : null,
        sortBy: _sortBy,
      );
      if (mounted) {
        setState(() {
          _serverResults = results;
          _searchingServer = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _serverResults = null;
          _searchingServer = false;
        });
      }
    }
  }

  List<({Listing listing, Business business, double distanceKm})> _results(
      AppState app) {
    if (_serverResults != null && !_deliveryOnly) {
      return _serverResults!
          .map((r) => (
                listing: r.listing,
                business: r.business,
                distanceKm: r.distanceKm ?? app.distanceToBusinessKm(r.business),
              ))
          .toList();
    }

    final q = _debouncedQuery;
    final out = <({Listing listing, Business business, double distanceKm})>[];

    for (final l in app.listings) {
      if (l.status.toUpperCase() != 'ACTIVE') continue;
      final b = app.businessById(l.businessId);
      if (b == null) continue;
      if (_selectedCategoryId != null && l.categoryId != _selectedCategoryId) {
        continue;
      }
      if (_listingTypeFilter != 'ALL' &&
          l.listingType.toUpperCase() != _listingTypeFilter) {
        continue;
      }
      if (_faydaOnly && !b.faydaVerified) continue;
      if (_deliveryOnly) {
        final pol = ListingCommercialPolicy.fromListing(
          listingType: l.listingType,
          metadata: l.metadata,
        );
        if (!pol.deliveryAvailable) continue;
      }

      final distKm = app.distanceToBusinessKm(b);
      if (_radiusKm != null && distKm > _radiusKm!) continue;

      if (q.isNotEmpty) {
        final hay =
            '${l.title} ${l.description} ${b.businessName} ${b.subCity} ${b.landmark}'
                .toLowerCase();
        if (!hay.contains(q)) continue;
      }

      out.add((listing: l, business: b, distanceKm: distKm));
    }

    switch (_sortBy) {
      case 'PRICE_ASC':
        out.sort((a, b) =>
            a.listing.effectivePrice.compareTo(b.listing.effectivePrice));
        break;
      case 'PRICE_DESC':
        out.sort((a, b) =>
            b.listing.effectivePrice.compareTo(a.listing.effectivePrice));
        break;
      case 'RATING':
        out.sort((a, b) => b.listing.ratingAvg.compareTo(a.listing.ratingAvg));
        break;
      case 'NEAREST':
      default:
        out.sort((a, b) => a.distanceKm.compareTo(b.distanceKm));
        break;
    }
    return out;
  }

  bool get _hasActiveFilters =>
      _selectedCategoryId != null ||
      _listingTypeFilter != 'ALL' ||
      _radiusKm != null ||
      _faydaOnly ||
      _deliveryOnly ||
      _sortBy != 'NEAREST';

  void _resetAll() {
    _searchDebounce?.cancel();
    _searchCtrl.clear();
    setState(() {
      _debouncedQuery = '';
      _selectedCategoryId = null;
      _listingTypeFilter = 'ALL';
      _radiusKm = null;
      _faydaOnly = false;
      _deliveryOnly = false;
      _sortBy = 'NEAREST';
      _serverResults = null;
    });
  }

  void _openFilterSheet() {
    final app = context.read<AppState>();
    showModalBottomSheet(
      context: context,
      backgroundColor: AppTheme.cardBg,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                const NySheetHandle(),
                const SizedBox(height: 14),
                Text(
                  app.t('filter_sort'),
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: AppTheme.ink,
                  ),
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  value: _sortBy,
                  decoration: InputDecoration(labelText: app.t('sort_by')),
                  items: [
                    DropdownMenuItem(value: 'NEAREST', child: Text(app.t('nearest'))),
                    DropdownMenuItem(
                        value: 'PRICE_ASC', child: Text(app.t('price_low_high'))),
                    DropdownMenuItem(
                        value: 'PRICE_DESC', child: Text(app.t('price_high_low'))),
                    DropdownMenuItem(value: 'RATING', child: Text(app.t('top_rated'))),
                  ],
                  onChanged: (v) {
                    setState(() => _sortBy = v ?? 'NEAREST');
                    setSheet(() {});
                  },
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<double?>(
                  value: _radiusKm,
                  decoration: InputDecoration(labelText: app.t('distance')),
                  items: [
                    DropdownMenuItem(value: null, child: Text(app.t('any_distance'))),
                    DropdownMenuItem(value: 3.0, child: Text(app.t('within_distance').replaceAll('{km}', '3'))),
                    DropdownMenuItem(value: 5.0, child: Text(app.t('within_distance').replaceAll('{km}', '5'))),
                    DropdownMenuItem(value: 10.0, child: Text(app.t('within_distance').replaceAll('{km}', '10'))),
                    DropdownMenuItem(value: 20.0, child: Text(app.t('within_distance').replaceAll('{km}', '20'))),
                  ],
                  onChanged: (v) {
                    setState(() => _radiusKm = v);
                    setSheet(() {});
                  },
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: _listingTypeFilter,
                  decoration: InputDecoration(labelText: app.t('category_type')),
                  items: [
                    DropdownMenuItem(value: 'ALL', child: Text(app.t('all'))),
                    DropdownMenuItem(value: 'PRODUCT', child: Text(app.t('cat_shops'))),
                    DropdownMenuItem(value: 'FOOD', child: Text(app.t('cat_restaurants'))),
                    DropdownMenuItem(value: 'SERVICE', child: Text(app.t('cat_services'))),
                    DropdownMenuItem(value: 'RENTAL', child: Text(app.t('cat_rentals'))),
                    DropdownMenuItem(
                        value: 'JOB_SEEKER', child: Text(app.t('cat_humanpower'))),
                    DropdownMenuItem(value: 'JOB', child: Text(app.t('jobs'))),
                    DropdownMenuItem(
                        value: 'HEALTHCARE', child: Text(app.t('healthcare'))),
                    DropdownMenuItem(value: 'EVENT', child: Text(app.t('events'))),
                  ],
                  onChanged: (v) {
                    setState(() => _listingTypeFilter = v ?? 'ALL');
                    setSheet(() {});
                  },
                ),
                const SizedBox(height: 8),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  activeThumbColor: AppTheme.primary,
                  value: _faydaOnly,
                  onChanged: (v) {
                    setState(() => _faydaOnly = v);
                    setSheet(() {});
                  },
                  title: Text(app.t('verified_providers_only'),
                      style: TextStyle(fontSize: 14, color: AppTheme.ink)),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  activeThumbColor: AppTheme.primary,
                  value: _deliveryOnly,
                  onChanged: (v) {
                    setState(() => _deliveryOnly = v);
                    setSheet(() {});
                  },
                  title: Text(app.t('delivery_available'),
                      style: TextStyle(fontSize: 14, color: AppTheme.ink)),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: NySecondaryButton(
                        label: app.t('reset'),
                        onPressed: () {
                          _resetAll();
                          Navigator.pop(ctx);
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: NyPrimaryButton(
                        label: app.t('apply'),
                        onPressed: () {
                          Navigator.pop(ctx);
                          _runServerSearch();
                        },
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    _syncPendingExplore(app);
    final items = _results(app);
    final bottomPad = app.cartCount > 0 ? 88.0 : 24.0;

    return SafeArea(
      bottom: false,
      child: RefreshIndicator(
        color: AppTheme.primary,
        onRefresh: () async {
          await app.loadCatalog(silent: false);
          await _runServerSearch();
        },
        child: CustomScrollView(
          slivers: [
            // Search & Header
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Expanded(
                          child: Text(
                            'Explore',
                            style: TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -0.4,
                              color: AppTheme.ink,
                            ),
                          ),
                        ),
                        ConstrainedBox(
                          constraints: BoxConstraints(maxWidth: 160),
                          child: NyLocationSelector(),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    NySearchBar(
                      controller: _searchCtrl,
                      hintText: app.t('search_hint'),
                      onChanged: _onSearchChanged,
                      onSubmitted: (_) => _runServerSearch(),
                      onClear: _resetAll,
                      onImageSearch: () => ImageSearchSheet.show(context),
                      onFilter: _openFilterSheet,
                      hasActiveFilter: _hasActiveFilters,
                    ),
                    const SizedBox(height: 10),

                    // Quick Filter Chips & Controls
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: [
                          _choiceChip(
                            label: app.t('all_services'),
                            selected: _listingTypeFilter == 'ALL' &&
                                _selectedCategoryId == null,
                            onTap: () {
                              setState(() {
                                _listingTypeFilter = 'ALL';
                                _selectedCategoryId = null;
                              });
                              _runServerSearch();
                            },
                          ),
                          const SizedBox(width: 8),
                          _choiceChip(
                            label: app.t('cat_shops'),
                            selected: _listingTypeFilter == 'PRODUCT',
                            onTap: () {
                              setState(() => _listingTypeFilter = 'PRODUCT');
                              _runServerSearch();
                            },
                          ),
                          const SizedBox(width: 8),
                          _choiceChip(
                            label: app.t('cat_restaurants'),
                            selected: _listingTypeFilter == 'FOOD',
                            onTap: () {
                              setState(() => _listingTypeFilter = 'FOOD');
                              _runServerSearch();
                            },
                          ),
                          const SizedBox(width: 8),
                          _choiceChip(
                            label: app.t('cat_services'),
                            selected: _listingTypeFilter == 'SERVICE',
                            onTap: () {
                              setState(() => _listingTypeFilter = 'SERVICE');
                              _runServerSearch();
                            },
                          ),
                          const SizedBox(width: 8),
                          _choiceChip(
                            label: app.t('cat_rentals'),
                            selected: _listingTypeFilter == 'RENTAL',
                            onTap: () {
                              setState(() => _listingTypeFilter = 'RENTAL');
                              _runServerSearch();
                            },
                          ),
                          const SizedBox(width: 8),
                          _choiceChip(
                            label: app.t('cat_humanpower'),
                            selected: _listingTypeFilter == 'JOB_SEEKER',
                            onTap: () {
                              setState(() => _listingTypeFilter = 'JOB_SEEKER');
                              _runServerSearch();
                            },
                          ),
                          ...app.categories.take(6).map((c) => Padding(
                                padding: const EdgeInsets.only(left: 8),
                                child: _choiceChip(
                                  label: c.labelFor(app.language.name),
                                  selected: _selectedCategoryId == c.id,
                                  onTap: () {
                                    setState(() {
                                      _selectedCategoryId =
                                          _selectedCategoryId == c.id
                                              ? null
                                              : c.id;
                                    });
                                    _runServerSearch();
                                  },
                                ),
                              )),
                        ],
                      ),
                    ),

                    if (_debouncedQuery.isEmpty && !_hasActiveFilters) ...[
                      const SizedBox(height: 10),
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: _suggestions
                              .map((term) => Padding(
                                    padding: const EdgeInsets.only(right: 6),
                                    child: InkWell(
                                      borderRadius: BorderRadius.circular(20),
                                      onTap: () {
                                        _searchCtrl.text = term;
                                        setState(() =>
                                            _debouncedQuery = term.toLowerCase());
                                        _runServerSearch();
                                      },
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 10, vertical: 5),
                                        decoration: BoxDecoration(
                                          color: AppTheme.champagneLight,
                                          borderRadius:
                                              BorderRadius.circular(20),
                                        ),
                                        child: Text(
                                          term,
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                            color: AppTheme.primary,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ))
                              .toList(),
                        ),
                      ),
                    ],

                    const SizedBox(height: 12),
                    Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 4,
                      runSpacing: 2,
                      children: [
                        Text(
                          app.t('results_count').replaceAll('{count}', '${items.length}'),
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: AppTheme.mutedInk,
                          ),
                        ),
                        if (_searchingServer)
                          const SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        if (app.compareListingIds.isNotEmpty)
                          TextButton.icon(
                            onPressed: () => CompareSheet.show(context),
                            icon: const Icon(Icons.compare_arrows_rounded,
                                size: 17),
                            label: Text(app.t('compare_count').replaceAll('{count}', '${app.compareListingIds.length}')),
                          ),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 34),
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 6),
                          ),
                          onPressed: () => setState(() => _showMap = !_showMap),
                          icon: Icon(
                            _showMap
                                ? Icons.view_list_rounded
                                : Icons.map_outlined,
                            size: 16,
                          ),
                          label: Text(_showMap ? app.t('list') : app.t('map'),
                              style: const TextStyle(fontSize: 12.5)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),

            if (_showMap)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  child: _buildMapCard(app, items),
                ),
              ),

            if (app.catalogLoading && app.listings.isEmpty)
              const SliverFillRemaining(
                child: NyCatalogSkeleton(),
              )
            else if (items.isEmpty)
              SliverFillRemaining(
                child: NyEmptyState(
                  icon: Icons.search_off_rounded,
                  title: app.t('no_results'),
                  subtitle: _hasActiveFilters || _debouncedQuery.isNotEmpty
                      ? app.t('try_clearing_search')
                      : null,
                  actionLabel: _hasActiveFilters || _debouncedQuery.isNotEmpty
                      ? app.t('clear_filters')
                      : app.t('retry'),
                  onAction: _hasActiveFilters || _debouncedQuery.isNotEmpty
                      ? _resetAll
                      : () => app.loadCatalog(silent: false),
                ),
              )
            else
              SliverPadding(
                padding: EdgeInsets.fromLTRB(16, 0, 16, bottomPad),
                sliver: SliverList.separated(
                  itemCount: items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
                  itemBuilder: (ctx, i) {
                    final pair = items[i];
                    return NyListingCard(
                      listing: pair.listing,
                      business: pair.business,
                      distanceKm: pair.distanceKm,
                      isFavorite: app.favoriteIds.contains(pair.listing.id),
                      onToggleFavorite: () {
                        if (app.currentUser == null) {
                          AuthSheet.show(context);
                        } else {
                          app.toggleFavorite(pair.listing.id);
                        }
                      },
                      onTap: () => ListingDetailSheet.show(
                        context,
                        listing: pair.listing,
                        business: pair.business,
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

  Widget _choiceChip({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 140),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: selected ? AppTheme.primary : AppTheme.cardBg,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected ? AppTheme.primary : AppTheme.border,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? Colors.white : AppTheme.ink,
          ),
        ),
      ),
    );
  }

  Widget _buildMapCard(
    AppState app,
    List<({Listing listing, Business business, double distanceKm})> items,
  ) {
    final markers = <Marker>[
      Marker(
        point: LatLng(app.userLat, app.userLng),
        width: 34,
        height: 34,
        child: const Icon(Icons.my_location_rounded,
            color: AppTheme.primary, size: 26),
      ),
      ...items.take(25).map(
            (p) => Marker(
              point: LatLng(p.business.latitude, p.business.longitude),
              width: 36,
              height: 36,
              child: GestureDetector(
                onTap: () => ListingDetailSheet.show(
                  context,
                  listing: p.listing,
                  business: p.business,
                ),
                child: const Icon(Icons.location_on_rounded,
                    color: AppTheme.primary, size: 32),
              ),
            ),
          ),
    ];

    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: SizedBox(
        height: 240,
        child: FlutterMap(
          options: MapOptions(
            initialCenter: LatLng(app.userLat, app.userLng),
            initialZoom: 12.5,
          ),
          children: [
            TileLayer(
              urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
              userAgentPackageName: 'com.nearestyou.mobile',
            ),
            MarkerLayer(markers: markers),
          ],
        ),
      ),
    );
  }
}
