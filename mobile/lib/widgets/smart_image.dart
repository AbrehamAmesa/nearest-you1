import 'dart:collection';
import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';

class SmartImage extends StatelessWidget {
  static const int _maxCacheEntries = 60;
  static final LinkedHashMap<String, Uint8List> _decodedCache =
      LinkedHashMap<String, Uint8List>();

  final String? source;
  final double? width;
  final double? height;
  final BoxFit fit;
  final BorderRadius? borderRadius;
  final IconData fallbackIcon;

  const SmartImage({
    super.key,
    required this.source,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.borderRadius,
    this.fallbackIcon = Icons.storefront_outlined,
  });

  static Uint8List? _decodeDataUrl(String raw) {
    final cached = _decodedCache.remove(raw);
    if (cached != null) {
      _decodedCache[raw] = cached;
      return cached;
    }
    final idx = raw.indexOf('base64,');
    if (idx < 0) return null;
    try {
      final bytes =
          base64Decode(raw.substring(idx + 7).replaceAll('\n', '').trim());
      if (bytes.isEmpty) return null;
      if (_decodedCache.length >= _maxCacheEntries) {
        _decodedCache.remove(_decodedCache.keys.first);
      }
      _decodedCache[raw] = bytes;
      return bytes;
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget child;
    final src = (source ?? '').trim();
    final dpr = MediaQuery.maybeDevicePixelRatioOf(context) ?? 2.0;
    final int? targetCacheWidth = (width != null && width!.isFinite && width! > 0)
        ? (width! * dpr).round().clamp(80, 1200)
        : null;

    if (src.isEmpty) {
      child = _fallback();
    } else if (src.startsWith('data:image')) {
      final bytes = _decodeDataUrl(src);
      if (bytes != null && bytes.isNotEmpty) {
        child = Image.memory(
          bytes,
          width: width,
          height: height,
          fit: fit,
          gaplessPlayback: true,
          cacheWidth: targetCacheWidth,
          errorBuilder: (_, __, ___) => _fallback(),
        );
      } else {
        child = _fallback();
      }
    } else if (src.startsWith('http://') || src.startsWith('https://')) {
      child = Image.network(
        src,
        width: width,
        height: height,
        fit: fit,
        gaplessPlayback: true,
        cacheWidth: targetCacheWidth,
        loadingBuilder: (_, img, progress) {
          if (progress == null) return img;
          return Container(
            width: width,
            height: height,
            color: AppTheme.primaryLight.withAlpha(140),
            alignment: Alignment.center,
            child: const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
          );
        },
        errorBuilder: (_, __, ___) => _fallback(),
      );
    } else {
      child = _fallback();
    }

    if (borderRadius != null) {
      return ClipRRect(borderRadius: borderRadius!, child: child);
    }
    return child;
  }

  Widget _fallback() {
    return Container(
      width: width,
      height: height,
      color: AppTheme.primaryLight,
      alignment: Alignment.center,
      child: Icon(
        fallbackIcon,
        color: AppTheme.primary.withAlpha(166),
        size: 30,
      ),
    );
  }
}
