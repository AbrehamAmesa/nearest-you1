import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/providers/app_state.dart';
import '../core/theme/app_theme.dart';
import 'loading_helpers.dart';
import 'smart_image.dart';

class NyBrandMark extends StatelessWidget {
  final double size;
  final bool showWordmark;

  const NyBrandMark({
    super.key,
    this.size = 32,
    this.showWordmark = true,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: AppTheme.primary,
            borderRadius: BorderRadius.circular(size * 0.30),
          ),
          alignment: Alignment.center,
          child: Icon(
            Icons.near_me_rounded,
            color: AppTheme.champagne,
            size: size * 0.56,
          ),
        ),
        if (showWordmark) ...[
          const SizedBox(width: 9),
          const Text(
            'Nearest You',
            style: TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.4,
              color: AppTheme.primary,
            ),
          ),
        ],
      ],
    );
  }
}

class NyLocationSelector extends StatelessWidget {
  final VoidCallback? onTap;

  const NyLocationSelector({super.key, this.onTap});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final label = app.detectingGps
        ? app.t('detecting_gps')
        : (app.detectedLocation?.label ?? 'Addis Ababa');

    return InkWell(
      onTap: onTap ?? () => showLocationPickerSheet(context),
      borderRadius: BorderRadius.circular(20),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.location_on_outlined,
              size: 16,
              color: AppTheme.primary,
            ),
            const SizedBox(width: 4),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: AppTheme.ink,
                ),
              ),
            ),
            const SizedBox(width: 2),
            const Icon(
              Icons.keyboard_arrow_down_rounded,
              size: 16,
              color: AppTheme.mutedInk,
            ),
          ],
        ),
      ),
    );
  }
}

Future<void> showLocationPickerSheet(BuildContext context) {
  const defaultSubCities = [
    {'name': 'Bole', 'lat': 8.9974, 'lng': 38.7868},
    {'name': 'Kirkos', 'lat': 9.0054, 'lng': 38.7578},
    {'name': 'Yeka', 'lat': 9.0355, 'lng': 38.8024},
    {'name': 'Arada', 'lat': 9.0331, 'lng': 38.7501},
    {'name': 'Lideta', 'lat': 9.0108, 'lng': 38.7327},
    {'name': 'Nifas Silk-Lafto', 'lat': 8.9690, 'lng': 38.7347},
    {'name': 'Kolfe Keranio', 'lat': 9.0063, 'lng': 38.6989},
    {'name': 'Gulele', 'lat': 9.0558, 'lng': 38.7351},
    {'name': 'Lemi Kura', 'lat': 9.0205, 'lng': 38.8673},
    {'name': 'Akaki Kality', 'lat': 8.8959, 'lng': 38.7892},
  ];

  return showModalBottomSheet(
    context: context,
    backgroundColor: AppTheme.cardBg,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (ctx) {
      final app = ctx.watch<AppState>();
      final known = app.knownLocations;
      return SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.of(ctx).size.height * 0.72,
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const NySheetHandle(),
                const SizedBox(height: 14),
                const Text(
                  'Choose Location',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: AppTheme.ink,
                  ),
                ),
                const SizedBox(height: 14),
                NyPrimaryButton(
                  loading: app.detectingGps,
                  icon: Icons.my_location_rounded,
                  label: app.t('update_gps'),
                  loadingLabel: app.t('detecting_gps'),
                  onPressed: () async {
                    await app.refreshExactGps();
                    if (ctx.mounted) Navigator.pop(ctx);
                  },
                ),
                const SizedBox(height: 16),
                const Text(
                  'Addis Ababa Areas',
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.mutedInk,
                  ),
                ),
                const SizedBox(height: 8),
                Flexible(
                  child: ListView(
                    shrinkWrap: true,
                    children: [
                      if (known.isNotEmpty)
                        ...known.take(12).map((kl) => ListTile(
                              dense: true,
                              contentPadding: EdgeInsets.zero,
                              leading: const Icon(Icons.place_outlined,
                                  color: AppTheme.primary, size: 20),
                              title: Text(
                                kl.name,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.ink,
                                ),
                              ),
                              subtitle: kl.subCity.isNotEmpty
                                  ? Text(kl.subCity,
                                      style: const TextStyle(
                                          fontSize: 12,
                                          color: AppTheme.mutedInk))
                                  : null,
                              onTap: () async {
                                await app.setManualLocation(
                                  lat: kl.latitude,
                                  lng: kl.longitude,
                                  label: kl.subCity.isNotEmpty
                                      ? '${kl.name}, ${kl.subCity}'
                                      : kl.name,
                                  subCity: kl.subCity,
                                );
                                if (ctx.mounted) Navigator.pop(ctx);
                              },
                            ))
                      else
                        ...defaultSubCities.map((sc) => ListTile(
                              dense: true,
                              contentPadding: EdgeInsets.zero,
                              leading: const Icon(Icons.place_outlined,
                                  color: AppTheme.primary, size: 20),
                              title: Text(
                                sc['name'] as String,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.ink,
                                ),
                              ),
                              onTap: () async {
                                final name = sc['name'] as String;
                                await app.setManualLocation(
                                  lat: sc['lat'] as double,
                                  lng: sc['lng'] as double,
                                  label: '$name, Addis Ababa',
                                  subCity: name,
                                );
                                if (ctx.mounted) Navigator.pop(ctx);
                              },
                            )),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}

class NySearchBar extends StatelessWidget {
  final TextEditingController? controller;
  final String hintText;
  final bool readOnly;
  final VoidCallback? onTap;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final VoidCallback? onClear;
  final VoidCallback? onImageSearch;
  final VoidCallback? onFilter;
  final bool hasActiveFilter;

  const NySearchBar({
    super.key,
    this.controller,
    required this.hintText,
    this.readOnly = false,
    this.onTap,
    this.onChanged,
    this.onSubmitted,
    this.onClear,
    this.onImageSearch,
    this.onFilter,
    this.hasActiveFilter = false,
  });

  @override
  Widget build(BuildContext context) {
    final hasText = controller != null && controller!.text.isNotEmpty;
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppTheme.border),
        boxShadow: AppTheme.softShadow,
      ),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: controller,
              readOnly: readOnly,
              onTap: onTap,
              onChanged: onChanged,
              onSubmitted: onSubmitted,
              textInputAction: TextInputAction.search,
              style: const TextStyle(fontSize: 14, color: AppTheme.ink),
              decoration: InputDecoration(
                hintText: hintText,
                hintStyle:
                    const TextStyle(fontSize: 13.5, color: AppTheme.mutedInk),
                prefixIcon: const Icon(Icons.search_rounded,
                    color: AppTheme.mutedInk, size: 20),
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                filled: false,
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 13),
              ),
            ),
          ),
          if (hasText && onClear != null)
            IconButton(
              onPressed: onClear,
              icon: const Icon(Icons.close_rounded,
                  size: 18, color: AppTheme.mutedInk),
              visualDensity: VisualDensity.compact,
            ),
          if (onImageSearch != null)
            IconButton(
              tooltip: 'Visual Search',
              onPressed: onImageSearch,
              icon: const Icon(Icons.center_focus_weak_rounded,
                  size: 20, color: AppTheme.primary),
              visualDensity: VisualDensity.compact,
            ),
          if (onFilter != null)
            Padding(
              padding: const EdgeInsets.only(right: 6),
              child: InkWell(
                onTap: onFilter,
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: hasActiveFilter
                        ? AppTheme.primary
                        : AppTheme.surfaceBg,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    Icons.tune_rounded,
                    size: 18,
                    color: hasActiveFilter ? Colors.white : AppTheme.primary,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class NySectionHeader extends StatelessWidget {
  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  const NySectionHeader({
    super.key,
    required this.title,
    this.actionLabel,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: const TextStyle(
              fontSize: 17.5,
              fontWeight: FontWeight.w700,
              letterSpacing: -0.3,
              color: AppTheme.ink,
            ),
          ),
        ),
        if (actionLabel != null && onAction != null)
          GestureDetector(
            onTap: onAction,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              child: Text(
                actionLabel!,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: AppTheme.primary,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class NyCategoryTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const NyCategoryTile({
    super.key,
    required this.icon,
    required this.label,
    this.selected = false,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: SizedBox(
        width: 72,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              width: 54,
              height: 54,
              decoration: BoxDecoration(
                color: selected ? AppTheme.primary : AppTheme.cardBg,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: selected ? AppTheme.primary : AppTheme.border,
                ),
                boxShadow: selected ? null : AppTheme.softShadow,
              ),
              child: Icon(
                icon,
                size: 24,
                color: selected ? AppTheme.champagne : AppTheme.primary,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                color: selected ? AppTheme.primary : AppTheme.ink,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class NyListingCard extends StatelessWidget {
  final Listing listing;
  final Business? business;
  final double? distanceKm;
  final bool isFavorite;
  final VoidCallback onTap;
  final VoidCallback? onToggleFavorite;
  final double? width;

  const NyListingCard({
    super.key,
    required this.listing,
    this.business,
    this.distanceKm,
    this.isFavorite = false,
    required this.onTap,
    this.onToggleFavorite,
    this.width,
  });

  String _priceLabel() {
    if (listing.isUnpaid) return 'Volunteer';
    if (listing.effectivePrice > 0) {
      return AppConfig.formatEtb(listing.effectivePrice);
    }
    if (listing.isQuoteBased) return 'Quote';
    return 'Inquire';
  }

  IconData _fallbackIcon() {
    switch (listing.listingType.toUpperCase()) {
      case 'FOOD':
        return Icons.restaurant_outlined;
      case 'SERVICE':
        return Icons.handyman_outlined;
      case 'RENTAL':
      case 'EVENT':
        return Icons.weekend_outlined;
      case 'JOB':
      case 'JOB_SEEKER':
        return Icons.work_outline_rounded;
      case 'HEALTHCARE':
        return Icons.medical_services_outlined;
      default:
        return Icons.storefront_outlined;
    }
  }

  @override
  Widget build(BuildContext context) {
    final subtitleParts = <String>[
      if (business != null && business!.businessName.isNotEmpty)
        business!.businessName,
      if (business != null && business!.subCity.isNotEmpty) business!.subCity,
    ];
    final hasRating = listing.ratingAvg > 0;
    final hasDist = distanceKm != null;

    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: width,
        decoration: BoxDecoration(
          color: AppTheme.cardBg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppTheme.border),
          boxShadow: AppTheme.softShadow,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Stack(
              children: [
                SmartImage(
                  source: listing.primaryImage,
                  width: double.infinity,
                  height: width != null ? 118 : 152,
                  fit: BoxFit.cover,
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(15),
                  ),
                  fallbackIcon: _fallbackIcon(),
                ),
                if (onToggleFavorite != null)
                  Positioned(
                    top: 8,
                    right: 8,
                    child: GestureDetector(
                      onTap: onToggleFavorite,
                      child: Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.92),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          isFavorite
                              ? Icons.favorite_rounded
                              : Icons.favorite_border_rounded,
                          size: 17,
                          color: isFavorite ? AppTheme.danger : AppTheme.ink,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    listing.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.2,
                      color: AppTheme.ink,
                    ),
                  ),
                  if (subtitleParts.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      subtitleParts.join(' · '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppTheme.mutedInk,
                      ),
                    ),
                  ],
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          _priceLabel(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.primary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (hasRating) ...[
                        const Icon(Icons.star_rounded,
                            size: 14, color: AppTheme.starGold),
                        const SizedBox(width: 2),
                        Text(
                          listing.ratingAvg.toStringAsFixed(1),
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AppTheme.ink,
                          ),
                        ),
                      ],
                      if (hasRating && hasDist)
                        const Text(' · ',
                            style: TextStyle(color: AppTheme.mutedInk)),
                      if (hasDist)
                        Text(
                          '${distanceKm!.toStringAsFixed(1)} km',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppTheme.mutedInk,
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class NyPrimaryButton extends StatelessWidget {
  final VoidCallback? onPressed;
  final String label;
  final String? loadingLabel;
  final bool loading;
  final IconData? icon;

  const NyPrimaryButton({
    super.key,
    required this.onPressed,
    required this.label,
    this.loadingLabel,
    this.loading = false,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 48,
      child: ElevatedButton(
        onPressed: loading ? null : onPressed,
        child: LoadingLabelRow(
          loading: loading,
          icon: icon,
          label: label,
          loadingLabel: loadingLabel,
        ),
      ),
    );
  }
}

class NySecondaryButton extends StatelessWidget {
  final VoidCallback? onPressed;
  final String label;
  final IconData? icon;

  const NySecondaryButton({
    super.key,
    required this.onPressed,
    required this.label,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 46,
      child: OutlinedButton(
        onPressed: onPressed,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 17),
              const SizedBox(width: 6),
            ],
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class NyStatusTag extends StatelessWidget {
  final String label;
  final Color? backgroundColor;
  final Color? textColor;

  const NyStatusTag({
    super.key,
    required this.label,
    this.backgroundColor,
    this.textColor,
  });

  factory NyStatusTag.forStatus(String raw) {
    final s = raw.toUpperCase();
    if (s.contains('PAID') ||
        s.contains('DELIVERED') ||
        s.contains('COMPLETED') ||
        s.contains('APPROVED') ||
        s.contains('VERIFIED') ||
        s.contains('ACCEPTED') ||
        s.contains('SETTLED')) {
      return NyStatusTag(
        label: raw.replaceAll('_', ' '),
        backgroundColor: AppTheme.primaryLight,
        textColor: AppTheme.primary,
      );
    }
    if (s.contains('CANCEL') ||
        s.contains('REJECT') ||
        s.contains('DISPUTE') ||
        s.contains('FAIL')) {
      return NyStatusTag(
        label: raw.replaceAll('_', ' '),
        backgroundColor: const Color(0xFFFCEAEA),
        textColor: AppTheme.danger,
      );
    }
    return NyStatusTag(
      label: raw.replaceAll('_', ' '),
      backgroundColor: AppTheme.champagneLight,
      textColor: AppTheme.primary,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: backgroundColor ?? AppTheme.primaryLight,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        label,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: textColor ?? AppTheme.primary,
        ),
      ),
    );
  }
}

class NySheetHandle extends StatelessWidget {
  const NySheetHandle({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 40,
        height: 4,
        decoration: BoxDecoration(
          color: AppTheme.border,
          borderRadius: BorderRadius.circular(4),
        ),
      ),
    );
  }
}

class NyEmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  const NyEmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.actionLabel,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 36),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 58,
              height: 58,
              decoration: const BoxDecoration(
                color: AppTheme.primaryLight,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 28, color: AppTheme.primary),
            ),
            const SizedBox(height: 14),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: AppTheme.ink,
              ),
            ),
            if (subtitle != null && subtitle!.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                subtitle!,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  color: AppTheme.mutedInk,
                ),
              ),
            ],
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 16),
              OutlinedButton(
                onPressed: onAction,
                child: Text(actionLabel!),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class NyErrorState extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;

  const NyErrorState({
    super.key,
    required this.message,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    return NyEmptyState(
      icon: Icons.wifi_off_rounded,
      title: 'Something went wrong',
      subtitle: message,
      actionLabel: 'Retry',
      onAction: onRetry,
    );
  }
}

class NySkeletonBox extends StatefulWidget {
  final double? width;
  final double height;
  final double radius;

  const NySkeletonBox({
    super.key,
    this.width,
    required this.height,
    this.radius = 12,
  });

  @override
  State<NySkeletonBox> createState() => _NySkeletonBoxState();
}

class _NySkeletonBoxState extends State<NySkeletonBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (_, __) {
        final color = Color.lerp(
          const Color(0xFFECE9E0),
          const Color(0xFFF6F4EE),
          _ctrl.value,
        );
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(widget.radius),
          ),
        );
      },
    );
  }
}

class NyCatalogSkeleton extends StatelessWidget {
  const NyCatalogSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
      children: [
        const NySkeletonBox(height: 48, radius: 14),
        const SizedBox(height: 18),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: List.generate(
            4,
            (_) => const NySkeletonBox(width: 68, height: 68, radius: 16),
          ),
        ),
        const SizedBox(height: 22),
        const NySkeletonBox(width: 140, height: 20, radius: 8),
        const SizedBox(height: 12),
        const NySkeletonBox(height: 210, radius: 16),
        const SizedBox(height: 14),
        const NySkeletonBox(height: 210, radius: 16),
      ],
    );
  }
}
