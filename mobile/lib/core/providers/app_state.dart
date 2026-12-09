import 'dart:async';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/app_config.dart';
import '../i18n/app_translations.dart';
import '../models/models.dart';
import '../services/api_client.dart';
import '../services/ws_service.dart';

class AppState extends ChangeNotifier {
  static const _prefTokenKey = 'ny_auth_token';
  static const _prefLangKey = 'ny_language';
  static const _prefRecentlyViewedKey = 'ny_recently_viewed';

  final ApiClient api = ApiClient();
  final LiveWsService ws = LiveWsService();
  StreamSubscription<WsEvent>? _wsSub;
  Timer? _heartbeatTimer;

  bool initialized = false;
  AppLanguage language = AppLanguage.en;
  int activeTabIndex = 0; // 0=Home, 1=Explore, 2=Bookings, 3=Favorites, 4=Profile

  // Auth & User
  DbUserRecord? currentUser;
  String? authToken;
  bool authLoading = false;

  // Location & GPS
  DetectedLocation? detectedLocation;
  double? gpsLat;
  double? gpsLng;
  bool detectingGps = false;
  String? gpsError;
  List<KnownLocationRecord> knownLocations = [];

  // Public Catalog
  bool catalogLoading = false;
  String? catalogError;
  List<Category> categories = [];
  List<CategoryDocumentRequirement> requirements = [];
  List<Business> businesses = [];
  List<Listing> listings = [];
  List<ReviewItem> recentReviews = [];
  List<LiveProviderMarker> liveProviders = [];
  List<RecommendedItem> recommendations = [];
  PlatformPolicy policy = const PlatformPolicy(
    currency: 'ETB',
    taxRatePercent: 15,
    deliveryBaseFee: 80,
    deliveryPerKmRate: 25,
    expressMultiplier: 1.4,
    rideBaseFare: 100,
    ridePerKmRate: 35,
    deliveryMatchRadiusKm: 5,
  );
  GroupDeliveryPolicy groupDeliveryPolicy = const GroupDeliveryPolicy();

  // Cart, Compare & Recently Viewed
  final List<CartItem> cart = [];
  final List<int> compareListingIds = [];
  List<int> recentlyViewedIds = [];

  // Explore coordination (from Home search or category strip)
  String? explorePendingQuery;
  String? explorePendingListingType;
  int? explorePendingCategoryId;
  int exploreNavSignal = 0;

  // User Workspace
  bool workspaceLoading = false;
  String? workspaceError;
  List<OrderRecord> myOrders = [];
  List<BookingRecord> myBookings = [];
  List<DeliveryRecord> myDeliveries = [];
  List<DeliveryGroupRecord> myDeliveryGroups = [];
  List<JobApplicationRecord> myApplications = [];
  List<int> favoriteIds = [];
  List<PendingNotificationItem> pendingNotifications = [];
  List<ChatThreadSummary> chatThreads = [];
  int groupUpdateVersion = 0;

  // External deep navigation requests (from notifications)
  String? pendingOpenThreadKey;
  String? pendingTrackCode;

  AppState() {
    _wsSub = ws.events.listen(_onWsEvent);
  }

  String t(String key) => AppTranslations.t(language, key);

  int get cartCount => cart.fold<int>(0, (sum, item) => sum + item.quantity);

  double get userLat =>
      gpsLat ?? detectedLocation?.lat ?? AppConfig.addisCenterLat;
  double get userLng =>
      gpsLng ?? detectedLocation?.lng ?? AppConfig.addisCenterLng;
  bool get hasExactGps => gpsLat != null && gpsLng != null;

  List<String> get availableSubCities {
    final active = knownLocations.where((k) => k.active).toList();
    if (active.isEmpty) return AppConfig.addisSubCities;
    final addis = active
        .where((k) => k.city.toLowerCase().contains('addis'))
        .toList();
    final source = addis.isNotEmpty ? addis : active;
    final seen = <String>{};
    final result = <String>[];
    for (final loc in source) {
      final sc = loc.subCity.trim();
      if (sc.isNotEmpty && seen.add(sc)) {
        result.add(sc);
      }
    }
    return result.isEmpty ? AppConfig.addisSubCities : result;
  }

  ({double lat, double lng})? coordsForSubCity(String subCity) {
    final norm = subCity.trim().toLowerCase();
    for (final loc in knownLocations) {
      if (loc.active && loc.subCity.trim().toLowerCase() == norm) {
        return (lat: loc.latitude, lng: loc.longitude);
      }
    }
    return null;
  }

  List<Listing> get recentlyViewedListings {
    final result = <Listing>[];
    for (final id in recentlyViewedIds) {
      final item = listingById(id);
      if (item != null) result.add(item);
    }
    return result;
  }

  List<Listing> get favoriteListings {
    final favSet = favoriteIds.toSet();
    return listings.where((l) => favSet.contains(l.id)).toList();
  }

  Business? businessById(int id) {
    for (final b in businesses) {
      if (b.id == id) return b;
    }
    return null;
  }

  Category? categoryById(int id) {
    for (final c in categories) {
      if (c.id == id) return c;
    }
    return null;
  }

  Listing? listingById(int id) {
    for (final l in listings) {
      if (l.id == id) return l;
    }
    return null;
  }

  double distanceToBusinessKm(Business b) {
    return AppConfig.haversineKm(userLat, userLng, b.latitude, b.longitude);
  }

  Future<void> bootstrap() async {
    final prefs = await SharedPreferences.getInstance();
    language = AppTranslations.parseLanguage(prefs.getString(_prefLangKey));
    final savedToken = prefs.getString(_prefTokenKey);
    if (savedToken != null && savedToken.isNotEmpty) {
      authToken = savedToken;
      api.authToken = savedToken;
    }
    final rawRecent = prefs.getStringList(_prefRecentlyViewedKey) ?? const [];
    recentlyViewedIds = rawRecent
        .map((s) => int.tryParse(s) ?? 0)
        .where((id) => id > 0)
        .take(10)
        .toList();

    initialized = true;
    notifyListeners();

    await loadCatalog(silent: false);

    if (authToken != null) {
      await refreshUserSession();
    }

    unawaited(refreshExactGps(silent: true));
  }

  Future<void> setLanguage(AppLanguage lang) async {
    language = lang;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefLangKey, lang.name);
    if (currentUser != null) {
      try {
        await api.updateProfile({'preferredLanguage': lang.name});
      } catch (_) {}
    }
  }

  void setTabIndex(int idx) {
    activeTabIndex = idx.clamp(0, 4);
    notifyListeners();
  }

  void openExplore({
    String? query,
    String? listingType,
    int? categoryId,
  }) {
    explorePendingQuery = query;
    explorePendingListingType = listingType;
    explorePendingCategoryId = categoryId;
    exploreNavSignal++;
    activeTabIndex = 1;
    notifyListeners();
  }

  void consumeExploreFilters() {
    explorePendingQuery = null;
    explorePendingListingType = null;
    explorePendingCategoryId = null;
  }

  Future<void> recordRecentlyViewed(int listingId) async {
    if (listingId <= 0) return;
    recentlyViewedIds.remove(listingId);
    recentlyViewedIds.insert(0, listingId);
    if (recentlyViewedIds.length > 10) {
      recentlyViewedIds = recentlyViewedIds.sublist(0, 10);
    }
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList(
        _prefRecentlyViewedKey,
        recentlyViewedIds.map((e) => e.toString()).toList(),
      );
    } catch (_) {}
  }

  Future<void> setManualLocation({
    required double lat,
    required double lng,
    required String label,
    String subCity = '',
  }) async {
    gpsLat = lat;
    gpsLng = lng;
    gpsError = null;
    detectedLocation = DetectedLocation(
      lat: lat,
      lng: lng,
      label: label,
      subCity: subCity,
      city: 'Addis Ababa',
      source: 'MANUAL',
      accuracyMode: 'PINNED',
    );
    notifyListeners();
    await loadCatalog(silent: true);
  }

  Future<void> loadCatalog({bool silent = true}) async {
    if (!silent) {
      catalogLoading = true;
      catalogError = null;
      notifyListeners();
    }
    try {
      final data = await api.getCatalog(lat: gpsLat, lng: gpsLng);
      final rawCats = (data['categories'] as List?) ?? const [];
      final rawReqs =
          ((data['documentRequirements'] ?? data['requirements']) as List?) ??
              const [];
      final rawBiz = (data['businesses'] as List?) ?? const [];
      final rawListings = (data['listings'] as List?) ?? const [];
      final rawReviews =
          ((data['reviews'] ?? data['recentReviews']) as List?) ?? const [];
      final rawProviders = (data['liveProviders'] as List?) ?? const [];
      final rawRecs = (data['recommendations'] as List?) ?? const [];
      final rawKnown = (data['knownLocations'] as List?) ?? const [];

      categories = rawCats
          .map((e) => Category.fromJson(Map<String, dynamic>.from(e as Map)))
          .where((c) => c.status.toUpperCase() == 'ACTIVE')
          .toList();
      requirements = rawReqs
          .map((e) => CategoryDocumentRequirement.fromJson(
              Map<String, dynamic>.from(e as Map)))
          .toList();
      businesses = rawBiz
          .map((e) => Business.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      listings = rawListings
          .map((e) => Listing.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      recentReviews = rawReviews
          .map((e) => ReviewItem.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      liveProviders = rawProviders
          .map((e) =>
              LiveProviderMarker.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      recommendations = rawRecs
          .map((e) =>
              RecommendedItem.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      knownLocations = rawKnown
          .map((e) =>
              KnownLocationRecord.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();

      if (data['policy'] is Map) {
        policy = PlatformPolicy.fromJson(
            Map<String, dynamic>.from(data['policy'] as Map));
      }

      final settingsRaw = data['settings'];
      if (settingsRaw is List) {
        for (final entry in settingsRaw) {
          if (entry is! Map) continue;
          final key = (entry['settingKey'] ?? '').toString();
          final val = entry['settingValue'];
          if (val is! Map) continue;
          final mapVal = Map<String, dynamic>.from(val);
          if (key == 'pricing_policy') {
            policy = PlatformPolicy.fromJson(mapVal);
          } else if (key == 'group_delivery_policy') {
            groupDeliveryPolicy = GroupDeliveryPolicy.fromJson(mapVal);
          }
        }
      } else if (settingsRaw is Map) {
        if (settingsRaw['pricing_policy'] is Map) {
          policy = PlatformPolicy.fromJson(
              Map<String, dynamic>.from(settingsRaw['pricing_policy'] as Map));
        }
        if (settingsRaw['group_delivery_policy'] is Map) {
          groupDeliveryPolicy = GroupDeliveryPolicy.fromJson(
            Map<String, dynamic>.from(
                settingsRaw['group_delivery_policy'] as Map),
          );
        }
      }

      if (data['detectedLocation'] is Map) {
        detectedLocation = DetectedLocation.fromJson(
            Map<String, dynamic>.from(data['detectedLocation'] as Map));
      }
      catalogError = null;
    } catch (e) {
      catalogError = e.toString();
    } finally {
      catalogLoading = false;
      notifyListeners();
    }
  }

  Future<void> refreshExactGps({bool silent = false}) async {
    if (!silent) {
      detectingGps = true;
      gpsError = null;
      notifyListeners();
    }
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        gpsError = 'Location services are disabled on this device.';
        detectingGps = false;
        notifyListeners();
        return;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied ||
          perm == LocationPermission.deniedForever) {
        gpsError = 'Location permission denied. Using Addis Ababa default.';
        detectingGps = false;
        notifyListeners();
        return;
      }
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 12),
        ),
      );
      gpsLat = pos.latitude;
      gpsLng = pos.longitude;
      gpsError = null;
      notifyListeners();

      await loadCatalog(silent: true);
      try {
        detectedLocation =
            await api.detectLocation(lat: gpsLat, lng: gpsLng);
      } catch (_) {}
      if (currentUser?.isVerifiedProvider == true) {
        try {
          await api.updateProviderLiveLocation(
            latitude: pos.latitude,
            longitude: pos.longitude,
            isLiveLocationActive: true,
          );
        } catch (_) {}
      }
    } catch (e) {
      if (!silent) {
        gpsError = 'Could not acquire GPS fix: $e';
      }
    } finally {
      detectingGps = false;
      notifyListeners();
    }
  }

  Future<void> signInWithEmail(String email, String password) async {
    authLoading = true;
    notifyListeners();
    try {
      final res = await api.login(email, password);
      await _applyAuthResponse(res);
    } finally {
      authLoading = false;
      notifyListeners();
    }
  }

  Future<void> signUpWithEmail({
    required String fullName,
    required String email,
    required String password,
    String? phoneNumber,
    String defaultSubCity = 'Bole',
  }) async {
    authLoading = true;
    notifyListeners();
    try {
      final res = await api.register(
        fullName: fullName,
        email: email,
        password: password,
        phoneNumber: phoneNumber,
        preferredLanguage: language.name,
        defaultSubCity: defaultSubCity,
        defaultLat: gpsLat,
        defaultLng: gpsLng,
      );
      await _applyAuthResponse(res);
    } finally {
      authLoading = false;
      notifyListeners();
    }
  }

  Future<void> _applyAuthResponse(Map<String, dynamic> res) async {
    final token = (res['token'] ?? '').toString();
    if (token.isEmpty) {
      throw ApiException(500, 'Authentication token missing in server response.');
    }
    authToken = token;
    api.authToken = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefTokenKey, token);

    if (res['user'] is Map) {
      currentUser =
          DbUserRecord.fromJson(Map<String, dynamic>.from(res['user'] as Map));
    } else {
      currentUser = await api.getMe();
    }
    _startAuthenticatedServices();
    await refreshWorkspace();
    notifyListeners();
  }

  Future<void> refreshUserSession() async {
    try {
      currentUser = await api.getMe();
      _startAuthenticatedServices();
      await refreshWorkspace();
    } on ApiException catch (e) {
      if (e.statusCode == 401 || e.statusCode == 403) {
        await signOut();
      }
    } catch (_) {}
    notifyListeners();
  }

  void _startAuthenticatedServices() {
    if (authToken != null && authToken!.isNotEmpty) {
      ws.connect(api.baseUrl, authToken);
      _heartbeatTimer?.cancel();
      _heartbeatTimer = Timer.periodic(const Duration(seconds: 45), (_) async {
        try {
          await api.heartbeat();
        } catch (_) {}
      });
    }
  }

  Future<void> refreshWorkspace({bool showSpinner = false}) async {
    if (currentUser == null) return;
    if (showSpinner ||
        (myOrders.isEmpty && myBookings.isEmpty && myDeliveries.isEmpty)) {
      workspaceLoading = true;
      workspaceError = null;
      notifyListeners();
    }
    try {
      final wsData = await api.getWorkspace();
      myOrders = ((wsData['orders'] as List?) ?? const [])
          .map((e) => OrderRecord.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      myBookings = ((wsData['bookings'] as List?) ?? const [])
          .map((e) =>
              BookingRecord.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      myDeliveries = ((wsData['deliveries'] as List?) ?? const [])
          .map((e) =>
              DeliveryRecord.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      final rawApps =
          (wsData['applications'] ?? wsData['jobApplications']) as List? ??
              const [];
      myApplications = rawApps
          .map((e) =>
              JobApplicationRecord.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      final rawFavs =
          (wsData['favorites'] ?? wsData['favoriteIds']) as List? ?? const [];
      favoriteIds = rawFavs
          .map((e) => e is Map ? parseInt(e['listingId']) : parseInt(e))
          .where((id) => id > 0)
          .toSet()
          .toList();
      workspaceError = null;
    } catch (e) {
      workspaceError = e.toString();
    } finally {
      workspaceLoading = false;
    }
    await Future.wait([
      refreshNotifications(),
      refreshChatThreads(),
      refreshDeliveryGroups(),
    ]);
    notifyListeners();
  }

  Future<void> refreshNotifications() async {
    if (currentUser == null) {
      pendingNotifications = [];
      return;
    }
    try {
      pendingNotifications = await api.getPendingNotifications();
    } catch (_) {}
    notifyListeners();
  }

  Future<void> refreshChatThreads() async {
    if (currentUser == null) {
      chatThreads = [];
      return;
    }
    try {
      chatThreads = await api.getChatThreads();
    } catch (_) {}
    notifyListeners();
  }

  Future<void> refreshDeliveryGroups() async {
    if (currentUser == null) {
      myDeliveryGroups = [];
      return;
    }
    try {
      myDeliveryGroups = await api.getMyDeliveryGroups();
    } catch (_) {}
    notifyListeners();
  }

  Future<void> signOut() async {
    currentUser = null;
    authToken = null;
    api.authToken = null;
    myOrders = [];
    myBookings = [];
    myDeliveries = [];
    myDeliveryGroups = [];
    myApplications = [];
    favoriteIds = [];
    pendingNotifications = [];
    chatThreads = [];
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;
    ws.disconnect();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_prefTokenKey);
    notifyListeners();
  }

  void _onWsEvent(WsEvent event) {
    if (currentUser == null) return;
    switch (event.type) {
      case 'chat:message':
        unawaited(refreshChatThreads());
        unawaited(refreshNotifications());
        break;
      case 'delivery_group:updated':
        groupUpdateVersion++;
        unawaited(refreshWorkspace());
        notifyListeners();
        break;
      case 'order:updated':
      case 'booking:updated':
      case 'application:updated':
      case 'delivery:updated':
      case 'payment:settled':
      case 'contract:updated':
        unawaited(refreshWorkspace());
        break;
    }
  }

  // ---------------- Cart & Compare ----------------

  void addToCart(Listing listing, Business business,
      {int quantity = 1, String? variant}) {
    final idx = cart.indexWhere(
        (c) => c.listing.id == listing.id && c.variant == variant);
    if (idx >= 0) {
      cart[idx] =
          cart[idx].copyWith(quantity: cart[idx].quantity + quantity);
    } else {
      cart.add(CartItem(
          listing: listing,
          business: business,
          quantity: quantity,
          variant: variant));
    }
    notifyListeners();
  }

  void updateCartQuantity(int listingId, String? variant, int nextQty) {
    final idx = cart.indexWhere(
        (c) => c.listing.id == listingId && c.variant == variant);
    if (idx < 0) return;
    if (nextQty <= 0) {
      cart.removeAt(idx);
    } else {
      cart[idx] = cart[idx].copyWith(quantity: nextQty);
    }
    notifyListeners();
  }

  void clearCart() {
    cart.clear();
    notifyListeners();
  }

  void toggleCompare(int listingId) {
    if (compareListingIds.contains(listingId)) {
      compareListingIds.remove(listingId);
    } else if (compareListingIds.length < 3) {
      compareListingIds.add(listingId);
    }
    notifyListeners();
  }

  Future<void> toggleFavorite(int listingId) async {
    if (currentUser == null) return;
    if (favoriteIds.contains(listingId)) {
      favoriteIds.remove(listingId);
    } else {
      favoriteIds.add(listingId);
    }
    notifyListeners();
    try {
      final saved = await api.toggleFavorite(listingId);
      if (saved == true && !favoriteIds.contains(listingId)) {
        favoriteIds.add(listingId);
      } else if (saved == false) {
        favoriteIds.remove(listingId);
      }
      notifyListeners();
    } catch (_) {}
  }

  void navigateFromNotification({
    String? threadKey,
    String? trackingCode,
    int tab = 2,
  }) {
    pendingOpenThreadKey = threadKey;
    pendingTrackCode = trackingCode;
    activeTabIndex = tab.clamp(0, 4);
    notifyListeners();
  }

  void consumeNotificationNavigation() {
    pendingOpenThreadKey = null;
    pendingTrackCode = null;
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    _heartbeatTimer?.cancel();
    ws.dispose();
    super.dispose();
  }
}
