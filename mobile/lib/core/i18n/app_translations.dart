enum AppLanguage { en, am, om }

class AppTranslations {
  static const Map<AppLanguage, String> languageLabels = {
    AppLanguage.en: 'English',
    AppLanguage.am: 'አማርኛ',
    AppLanguage.om: 'Afaan Oromoo',
  };

  static AppLanguage parseLanguage(String? code) {
    switch ((code ?? '').toLowerCase()) {
      case 'am':
        return AppLanguage.am;
      case 'om':
        return AppLanguage.om;
      default:
        return AppLanguage.en;
    }
  }

  static String codeOf(AppLanguage lang) => lang.name;

  static const Map<String, Map<String, String>> _strings = {
    'en': {
      'app_title': 'Nearest You',
      'nav_home': 'Home',
      'nav_explore': 'Explore',
      'nav_bookings': 'Bookings',
      'nav_favorites': 'Favorites',
      'nav_profile': 'Profile',
      'nav_discover': 'Explore',
      'nav_delivery': 'Delivery',
      'nav_activity': 'Bookings',
      'nav_business': 'Business',
      'sign_in': 'Sign In',
      'sign_up': 'Sign Up',
      'profile': 'Profile',
      'cart': 'Cart',
      'compare': 'Compare',
      'notifications': 'Notifications',
      'search_hint': 'Search shops, services, restaurants...',
      'all_services': 'All',
      'nearby_title': 'Nearby',
      'recommended_title': 'Recommended',
      'recently_viewed': 'Recently Viewed',
      'nearest_first': 'Nearest',
      'showing_before_gps': 'Showing Addis Ababa listings',
      'detecting_gps': 'Locating...',
      'update_gps': 'Use GPS',
      'scan_image': 'Visual Search',
      'advertise_self': 'Job Seeker Profile',
      'add_to_cart': 'Add to Cart',
      'book_now': 'Book Now',
      'calculate_book': 'Get Estimate',
      'reserve_dates': 'Reserve Dates',
      'view_apply': 'Apply Now',
      'hire_contact': 'Message',
      'live_chat': 'Chat',
      'no_results': 'No listings found',
      'delivery_title': 'Delivery & Rides',
      'tab_request_ride': 'Request',
      'tab_track_live': 'Track',
      'tab_partner': 'Partner',
      'activity_title': 'Bookings & Orders',
      'business_title': 'Business Portal',
      'tax_from_seller': 'Tax included',
      'tax_from_buyer': '+15% VAT',
      'free_delivery_radius': 'Free delivery up to',
      'voice_hold_or_tap': 'Tap mic to record',
      'voice_recording': 'Recording... Tap to send',
      'open_payment_details': 'Receipt',
      'pay_now': 'Pay Now',
      'cat_shops': 'Shops',
      'cat_restaurants': 'Restaurants',
      'cat_services': 'Services',
      'cat_rentals': 'Rentals',
      'cat_humanpower': 'Humanpower',
      'cat_delivery': 'Delivery',
    },
    'am': {
      'app_title': 'Nearest You',
      'nav_home': 'መነሻ',
      'nav_explore': 'አስስ',
      'nav_bookings': 'ትዕዛዞች',
      'nav_favorites': 'ተወዳጆች',
      'nav_profile': 'መለያ',
      'nav_discover': 'አስስ',
      'nav_delivery': 'መላኪያ',
      'nav_activity': 'ትዕዛዞች',
      'nav_business': 'ንግድ',
      'sign_in': 'ግባ',
      'sign_up': 'ተመዝገብ',
      'profile': 'መለያ',
      'cart': 'ጋሪ',
      'compare': 'አወዳድር',
      'notifications': 'ማሳወቂያዎች',
      'search_hint': 'ሱቆችን፣ አገልግሎቶችን፣ ምግብ ቤቶችን ይፈልጉ...',
      'all_services': 'ሁሉም',
      'nearby_title': 'በአቅራቢያ',
      'recommended_title': 'የተመከሩ',
      'recently_viewed': 'በቅርቡ የታዩ',
      'nearest_first': 'ቅርብ',
      'showing_before_gps': 'የአዲስ አበባ አገልግሎቶች',
      'detecting_gps': 'ቦታ በመለየት ላይ...',
      'update_gps': 'ጂፒኤስ ይጠቀሙ',
      'scan_image': 'በምስል ፈልግ',
      'advertise_self': 'የስራ ፈላጊ መገለጫ',
      'add_to_cart': 'ወደ ጋሪ ጨምር',
      'book_now': 'አሁን ይዘዙ',
      'calculate_book': 'ዋጋ አስላ',
      'reserve_dates': 'ቀን ይያዙ',
      'view_apply': 'አመልክት',
      'hire_contact': 'መልዕክት',
      'live_chat': 'ውይይት',
      'no_results': 'ምንም ውጤት አልተገኘም',
      'delivery_title': 'መላኪያ እና ትራንስፖርት',
      'tab_request_ride': 'ይዘዙ',
      'tab_track_live': 'ክትትል',
      'tab_partner': 'አሽከርካሪ',
      'activity_title': 'ትዕዛዞች እና ቀጠሮዎች',
      'business_title': 'የንግድ ፖርታል',
      'tax_from_seller': 'ታክስ የተካተተ',
      'tax_from_buyer': '+15% VAT',
      'free_delivery_radius': 'ነፃ መላኪያ እስከ',
      'voice_hold_or_tap': 'ለመቅዳት ማይክ ይንኩ',
      'voice_recording': 'በመቅዳት ላይ... ለመላክ ይንኩ',
      'open_payment_details': 'ደረሰኝ',
      'pay_now': 'አሁን ክፈል',
      'cat_shops': 'ሱቆች',
      'cat_restaurants': 'ምግብ ቤቶች',
      'cat_services': 'አገልግሎቶች',
      'cat_rentals': 'ኪራዮች',
      'cat_humanpower': 'ሰራተኞች',
      'cat_delivery': 'መላኪያ',
    },
    'om': {
      'app_title': 'Nearest You',
      'nav_home': 'Mana',
      'nav_explore': 'Sakatta’i',
      'nav_bookings': 'Qabannaa',
      'nav_favorites': 'Jaallatamoo',
      'nav_profile': 'Eenyummaa',
      'nav_discover': 'Sakatta’i',
      'nav_delivery': 'Ergaa',
      'nav_activity': 'Qabannaa',
      'nav_business': 'Daldala',
      'sign_in': 'Seeni',
      'sign_up': 'Galmaa’i',
      'profile': 'Eenyummaa',
      'cart': 'Kuusaa',
      'compare': 'Walbira Qabi',
      'notifications': 'Beeksisota',
      'search_hint': 'Suuqii, tajaajila, mana nyaataa barbaadi...',
      'all_services': 'Hunda',
      'nearby_title': 'Dhiyoo Keetti',
      'recommended_title': 'Kan Gorfaman',
      'recently_viewed': 'Dhiheenya Kan Ilaalte',
      'nearest_first': 'Dhiyoo',
      'showing_before_gps': 'Tajaajiloota Finfinnee',
      'detecting_gps': 'Iddoo adda baasaa jira...',
      'update_gps': 'GPS Fayyadami',
      'scan_image': 'Suuraan Barbaadi',
      'advertise_self': 'Of Beeksisi',
      'add_to_cart': 'Kuusaatti Dabali',
      'book_now': 'Amma Ajaji',
      'calculate_book': 'Gatiii Shallagi',
      'reserve_dates': 'Guyyaa Qabadhu',
      'view_apply': 'Iyyadhu',
      'hire_contact': 'Ergaa',
      'live_chat': 'Marii',
      'no_results': 'Bu’aan hin argamne',
      'delivery_title': 'Ergaa fi Geejjiba',
      'tab_request_ride': 'Ajaji',
      'tab_track_live': 'Hordofi',
      'tab_partner': 'Konkolaachisaa',
      'activity_title': 'Ajajoota fi Qabannaa',
      'business_title': 'Poortaalii Daldalaa',
      'tax_from_seller': 'Gibirri dabalameera',
      'tax_from_buyer': '+15% VAT',
      'free_delivery_radius': 'Geessuun bilisaa hanga',
      'voice_hold_or_tap': 'Waraabuuf maayikii tuqi',
      'voice_recording': 'Waraabamaa jira... Erguuf tuqi',
      'open_payment_details': 'Nagahee',
      'pay_now': 'Amma Kaffali',
      'cat_shops': 'Suuqii',
      'cat_restaurants': 'Mana Nyaataa',
      'cat_services': 'Tajaajila',
      'cat_rentals': 'Kiraa',
      'cat_humanpower': 'Hojjettoota',
      'cat_delivery': 'Ergaa',
    },
  };

  static String t(AppLanguage lang, String key) {
    return _strings[lang.name]?[key] ?? _strings['en']?[key] ?? key;
  }

  static String formatPricingModel(String? model) {
    final key = (model ?? 'FIXED').toUpperCase();
    switch (key) {
      case 'ONE_TIME_CONTRACT':
        return 'One-Time Contract';
      case 'FULL_TIME':
        return 'Full-Time';
      case 'PER_HOUR':
        return 'Per Hour';
      case 'PER_DAY':
        return 'Per Day';
      case 'PER_MONTH':
        return 'Per Month';
      case 'PER_SESSION':
        return 'Per Session';
      case 'PER_UNIT':
        return 'Per Unit';
      case 'CALCULATED':
        return 'Estimated';
      case 'FIXED':
        return 'Fixed';
      case 'NEGOTIABLE':
        return 'Negotiable';
      case 'SALARY_RANGE':
        return 'Salary Range';
      default:
        return key.replaceAll('_', ' ');
    }
  }
}
