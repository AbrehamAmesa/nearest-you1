import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';

class LoadingLabelRow extends StatelessWidget {
  final bool loading;
  final String label;
  final String? loadingLabel;
  final Color? indicatorColor;
  final IconData? icon;

  const LoadingLabelRow({
    super.key,
    required this.loading,
    required this.label,
    this.loadingLabel,
    this.indicatorColor,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final fg = indicatorColor ??
        IconTheme.of(context).color ??
        Colors.white;
    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (loading) ...[
          SizedBox(
            width: 16,
            height: 16,
            child: CircularProgressIndicator(
              strokeWidth: 2.2,
              valueColor: AlwaysStoppedAnimation<Color>(fg),
            ),
          ),
          const SizedBox(width: 8),
        ] else if (icon != null) ...[
          Icon(icon, size: 17),
          const SizedBox(width: 6),
        ],
        Flexible(
          child: Text(
            loading ? (loadingLabel ?? label) : label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}

class CenteredLoadingView extends StatelessWidget {
  final String message;
  final String? subtitle;

  const CenteredLoadingView({
    super.key,
    required this.message,
    this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.border),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(
            width: 30,
            height: 30,
            child: CircularProgressIndicator(strokeWidth: 2.8),
          ),
          const SizedBox(height: 14),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              fontSize: 13.5,
              color: AppTheme.ink,
            ),
          ),
          if (subtitle != null && subtitle!.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              subtitle!,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 12,
                color: AppTheme.mutedInk,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
