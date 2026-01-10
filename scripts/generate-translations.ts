import { Translate } from '@google-cloud/translate/build/src/v2';

const ALL_UI_STRINGS = {
  settings: {
    themeSettings: "Theme Settings",
    appearance: "Appearance",
    themeMode: "Theme Mode",
    light: "Light",
    dark: "Dark",
    auto: "Auto",
    system: "System",
    active: "Active",
    darkMode: "Dark Mode",
    autoLighting: "Auto Lighting",
    autoLightingDesc: "Automatically switch between light and dark theme based on local sunset and sunrise times in Bonaire",
    notificationSettings: "Notification Settings",
    privacySettings: "Privacy Settings",
    pushNotifications: "Push Notifications",
    orderUpdates: "Order Updates",
    orderUpdatesDesc: "Get notified about your order status",
    promotions: "Promotions",
    promotionsDesc: "Receive special offers and deals",
    newMessages: "New Messages",
    newMessagesDesc: "Get notified when you receive new messages",
    profileVisibility: "Profile Visibility",
    public: "Public",
    friendsOnly: "Friends Only",
    private: "Private",
    shareFavorites: "Share Favorites",
    shareFavoritesDesc: "Allow others to see your favorite places",
    shareWishlist: "Share Wishlist",
    shareWishlistDesc: "Allow others to see your wishlist",
    allowGifts: "Allow Gifts from Friends",
    allowGiftsDesc: "Allow friends to send you gifts",
    locationSettings: "Location Settings"
  },
  auth: {
    loginSuccessful: "Login Successful",
    signedInWith: "Signed in with",
    loginFailed: "Login Failed",
    couldNotSignIn: "Could not sign in with social account",
    emailRequired: "Email Required",
    enterEmailAddress: "Please enter your email address",
    passwordResetSent: "Password Reset Email Sent",
    checkEmailForReset: "Check your email for instructions to reset your password",
    passwordResetFailed: "Password Reset Failed",
    couldNotSendReset: "Could not send password reset email",
    username: "Username",
    usernameEmailOrId: "Username, email, or account ID",
    usernameRequired: "Username, email, or account ID is required",
    passwordRequired: "Password is required",
    confirmPasswordRequired: "Confirm password is required",
    passwordsDoNotMatch: "Passwords do not match",
    keepLoggedIn: "Keep me logged in",
    forgotPassword: "Forgot Password?",
    continueWith: "Or continue with",
    newToPlatform: "New to inBonaire?",
    createAccount: "Create Account",
    alreadyHaveAccount: "Already have an account?",
    signIn: "Sign In",
    chooseAccountType: "Choose your account type",
    personalAccount: "Personal Account",
    personalAccountDesc: "For customers who want to explore, order, and save favorites",
    businessAccount: "Business Account",
    businessAccountDesc: "For business owners who want to list and manage their business",
    next: "Next",
    createPersonalAccount: "Create Personal Account",
    createBusinessAccount: "Create Business Account",
    fullName: "Full Name",
    email: "Email",
    phone: "Phone Number",
    registerNow: "Register Now"
  },
  profile: {
    myProfile: "My Profile",
    dashboard: "Dashboard",
    inWallet: "inWallet",
    settings: "Settings",
    accountInfo: "Account Information",
    memberSince: "Member Since",
    accountNumber: "Account Number",
    displayName: "Display Name",
    bio: "Bio",
    editProfile: "Edit Profile",
    saveChanges: "Save Changes",
    changeBanner: "Change Banner",
    changePhoto: "Change Photo",
    recentActivity: "Recent Activity",
    viewAllOrders: "View All Orders",
    savedAddresses: "Saved Addresses",
    paymentMethods: "Payment Methods",
    addNewAddress: "Add New Address",
    addNewCard: "Add New Card",
    setAsDefault: "Set as Default",
    default: "Default"
  },
  wallet: {
    balance: "Balance",
    currentBalance: "Current Balance",
    availableBalance: "Available Balance",
    frozenFunds: "Frozen Funds",
    addFunds: "Add Funds",
    withdraw: "Withdraw",
    transactionHistory: "Transaction History",
    noTransactions: "No transactions yet",
    deposit: "Deposit",
    payment: "Payment",
    refund: "Refund",
    giftReceived: "Gift Received",
    giftSent: "Gift Sent",
    pending: "Pending",
    completed: "Completed",
    failed: "Failed"
  },
  checkout: {
    orderSummary: "Order Summary",
    orderType: "Order Type",
    payment: "Payment",
    receipt: "Receipt",
    subtotal: "Subtotal",
    deliveryFee: "Delivery Fee",
    bookingFee: "Booking Fee",
    transactionFee: "Transaction Fee",
    tip: "Tip",
    total: "Total",
    addTip: "Add Tip",
    noTip: "No Tip",
    customTip: "Custom",
    dineIn: "Dine-In",
    takeout: "Takeout",
    delivery: "Delivery",
    pickup: "Pickup",
    gift: "Gift",
    booking: "Booking",
    mobileService: "Mobile Service",
    selectOrderType: "Select Order Type",
    deliveryAddress: "Delivery Address",
    pickupTime: "Pickup Time",
    bookingDate: "Booking Date",
    bookingTime: "Booking Time",
    partySize: "Party Size",
    guests: "guests",
    recipientName: "Recipient Name",
    recipientPhone: "Recipient Phone",
    giftMessage: "Gift Message",
    orderNotes: "Order Notes",
    paymentMethod: "Payment Method",
    creditCard: "Credit Card",
    cash: "Cash",
    qrPayment: "QR Payment",
    walletPayment: "Wallet Payment",
    splitPayment: "Split Payment",
    payWithWallet: "Pay with Wallet",
    insufficientFunds: "Insufficient funds",
    placeOrder: "Place Order",
    processing: "Processing...",
    orderPlaced: "Order Placed!",
    orderNumber: "Order Number",
    estimatedTime: "Estimated Time",
    trackOrder: "Track Order",
    printReceipt: "Print Receipt",
    emailReceipt: "Email Receipt",
    shareReceipt: "Share Receipt",
    done: "Done",
    backToMenu: "Back to Menu",
    continueShopping: "Continue Shopping"
  },
  orders: {
    myOrders: "My Orders",
    incomingOrders: "Incoming Orders",
    myPurchases: "My Purchases",
    orderHistory: "Order History",
    noOrders: "No orders yet",
    orderStatus: "Order Status",
    pending: "Pending",
    confirmed: "Confirmed",
    preparing: "Preparing",
    ready: "Ready",
    readyForPickup: "Ready for Pickup",
    outForDelivery: "Out for Delivery",
    delivered: "Delivered",
    completed: "Completed",
    cancelled: "Cancelled",
    refunded: "Refunded",
    viewDetails: "View Details",
    reorder: "Reorder",
    cancelOrder: "Cancel Order",
    orderPlacedOn: "Order placed on",
    items: "items"
  },
  search: {
    searchPlaceholder: "Search...",
    restaurants: "Restaurants",
    shops: "Shops",
    services: "Services",
    events: "Events",
    noResultsFound: "No results found",
    tryDifferentTerms: "Try adjusting your search terms",
    clearSearch: "Clear Search",
    recentSearches: "Recent Searches",
    popularSearches: "Popular Searches",
    filterBy: "Filter by",
    sortBy: "Sort by",
    distance: "Distance",
    rating: "Rating",
    price: "Price",
    relevance: "Relevance"
  },
  favorites: {
    myFavorites: "My Favorites",
    savedPlaces: "Saved Places",
    reels: "Reels",
    watchAll: "Watch All",
    noFavorites: "No favorites yet",
    saveFavoritesDesc: "Save your favorite places for quick access later.",
    exploreBusinesses: "Explore Businesses",
    removeFromFavorites: "Remove from Favorites",
    addToFavorites: "Add to Favorites"
  },
  business: {
    businessNotFound: "Business Not Found",
    businessNotFoundDesc: "The business you're looking for doesn't exist or has been removed.",
    loadingDetails: "Loading business details...",
    overview: "Overview",
    menuItems: "Menu Items",
    products: "Products",
    servicesOffered: "Services Offered",
    reviews: "Reviews",
    writeReview: "Write a Review",
    seeAllReviews: "See All Reviews",
    gallery: "Gallery",
    contactInfo: "Contact Information",
    openNow: "Open Now",
    closed: "Closed",
    opensAt: "Opens at",
    closesAt: "Closes at",
    getDirections: "Get Directions",
    call: "Call",
    share: "Share",
    website: "Website",
    deliveryAvailable: "Delivery Available",
    pickupAvailable: "Pickup Available",
    reservationsAvailable: "Reservations Available"
  },
  common: {
    yes: "Yes",
    no: "No",
    ok: "OK",
    error: "Error",
    success: "Success",
    warning: "Warning",
    info: "Info",
    retry: "Retry",
    refresh: "Refresh",
    loading: "Loading...",
    pleaseWait: "Please wait...",
    somethingWentWrong: "Something went wrong",
    tryAgain: "Try again",
    goBack: "Go Back",
    continue: "Continue",
    skip: "Skip",
    next: "Next",
    previous: "Previous",
    finish: "Finish",
    apply: "Apply",
    reset: "Reset",
    clear: "Clear",
    selectAll: "Select All",
    deselectAll: "Deselect All",
    showMore: "Show More",
    showLess: "Show Less",
    seeAll: "See All",
    viewMore: "View More",
    learnMore: "Learn More"
  },
  home: {
    dealsOfTheWeek: "Deals of the Week",
    viewAll: "View All",
    loadingDeals: "Loading deals...",
    noDeals: "No deals available",
    nearYou: "Near You",
    trending: "Trending",
    newArrivals: "New Arrivals",
    topRated: "Top Rated",
    recommended: "Recommended for You"
  },
  messages: {
    messages: "Messages",
    noMessages: "No messages yet",
    typeMessage: "Type a message...",
    send: "Send",
    online: "Online",
    offline: "Offline",
    lastSeen: "Last seen",
    typing: "typing..."
  },
  toasts: {
    orderPlaced: "Order placed successfully!",
    orderCancelled: "Order cancelled",
    itemAdded: "Item added to cart",
    itemRemoved: "Item removed from cart",
    savedToFavorites: "Saved to favorites",
    removedFromFavorites: "Removed from favorites",
    profileUpdated: "Profile updated successfully",
    settingsSaved: "Settings saved",
    passwordChanged: "Password changed successfully",
    paymentSuccessful: "Payment successful",
    paymentFailed: "Payment failed",
    copiedToClipboard: "Copied to clipboard"
  }
};

async function translateStrings() {
  let credentials;
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
  }

  const translate = new Translate({
    credentials,
    projectId: credentials?.project_id
  });

  const targetLanguages = [
    { code: 'nl', name: 'Dutch' },
    { code: 'es', name: 'Spanish' },
    { code: 'pap', name: 'Papiamentu' }
  ];

  const results: Record<string, Record<string, any>> = {};

  for (const lang of targetLanguages) {
    console.log(`\nTranslating to ${lang.name} (${lang.code})...`);
    results[lang.code] = {};

    for (const [category, strings] of Object.entries(ALL_UI_STRINGS)) {
      results[lang.code][category] = {};
      const entries = Object.entries(strings);
      
      const texts = entries.map(([_, value]) => value);
      
      try {
        const [translations] = await translate.translate(texts, lang.code === 'pap' ? 'nl' : lang.code);
        const translatedArray = Array.isArray(translations) ? translations : [translations];
        
        entries.forEach(([key], idx) => {
          results[lang.code][category][key] = translatedArray[idx];
        });
        
        console.log(`  ✓ ${category}: ${entries.length} strings translated`);
      } catch (error) {
        console.error(`  ✗ ${category}: Translation failed`, error);
        entries.forEach(([key, value]) => {
          results[lang.code][category][key] = value;
        });
      }
      
      await new Promise(r => setTimeout(r, 100));
    }
  }

  console.log('\n=== TRANSLATION RESULTS ===\n');
  console.log(JSON.stringify(results, null, 2));
}

translateStrings().catch(console.error);
