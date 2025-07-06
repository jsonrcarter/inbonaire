import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  X, 
  ChevronRight, 
  MapPin, 
  Search, 
  MessageCircle, 
  Settings,
  Utensils,
  Filter,
  Sparkles,
  Heart,
  ShoppingBag,
  ArrowRight,
  CheckCircle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface TourStep {
  id: string;
  tab: string;
  target: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  position: 'top' | 'bottom' | 'left' | 'right' | 'center';
  spotlight?: boolean;
  action?: 'click' | 'swipe' | 'none';
}

interface UserTourProps {
  isActive: boolean;
  currentTab: string;
  onComplete: () => void;
  onSkip: () => void;
}

export default function UserTour({ 
  isActive, 
  currentTab, 
  onComplete, 
  onSkip 
}: UserTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [autoProgressTimer, setAutoProgressTimer] = useState<NodeJS.Timeout | null>(null);
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const tourRef = useRef<HTMLDivElement>(null);

  // Define tour steps for each tab
  const tourSteps: TourStep[] = [
    // Home Tab Steps
    {
      id: 'home_location',
      tab: 'home',
      target: '[data-tour="location-flag"]',
      title: 'Set Your Island Location',
      description: 'Set your island to see local gems and businesses near you! 📍',
      icon: <MapPin className="h-4 w-4" />,
      position: 'bottom',
      spotlight: true,
    },
    {
      id: 'home_search',
      tab: 'home',
      target: '[data-tour="search-bar"]',
      title: 'Find Everything',
      description: 'Find businesses, friends, or services with our smart search! 🔍',
      icon: <Search className="h-4 w-4" />,
      position: 'bottom',
      spotlight: true,
    },
    {
      id: 'home_swipe',
      tab: 'home',
      target: '[data-tour="swipe-demo"]',
      title: 'Swipe for News',
      description: 'Swipe left→right for news and community updates! 📰',
      icon: <ArrowRight className="h-4 w-4" />,
      position: 'center',
      action: 'swipe',
    },

    // Food Tab Steps
    {
      id: 'food_filters',
      tab: 'food',
      target: '[data-tour="dietary-filters"]',
      title: 'Dietary Preferences',
      description: 'Tap here for vegan, gluten-free, and healthy options! 🥗',
      icon: <Filter className="h-4 w-4" />,
      position: 'bottom',
      spotlight: true,
    },
    {
      id: 'food_restaurant',
      tab: 'food',
      target: '[data-tour="restaurant-card"]',
      title: 'Browse & Order',
      description: 'Browse menus and place orders directly from restaurants! 🍽️',
      icon: <Utensils className="h-4 w-4" />,
      position: 'top',
      spotlight: true,
      action: 'click',
    },

    // Shopping Tab Steps
    {
      id: 'shopping_categories',
      tab: 'shopping',
      target: '[data-tour="shop-categories"]',
      title: 'Shop Categories',
      description: 'Explore local shops by category and find unique items! 🛍️',
      icon: <ShoppingBag className="h-4 w-4" />,
      position: 'bottom',
      spotlight: true,
    },

    // Messages Tab Steps
    {
      id: 'messages_chat',
      tab: 'messages',
      target: '[data-tour="chat-icon"]',
      title: 'Instant Messaging',
      description: 'Message friends or businesses instantly for quick communication! 💬',
      icon: <MessageCircle className="h-4 w-4" />,
      position: 'bottom',
      spotlight: true,
    },
    {
      id: 'messages_friends',
      tab: 'messages',
      target: '[data-tour="friend-list"]',
      title: 'Friend List',
      description: 'Save contacts for quick gifting and easy access! ❤️',
      icon: <Heart className="h-4 w-4" />,
      position: 'left',
      spotlight: true,
    },

    // Profile Tab Steps
    {
      id: 'profile_settings',
      tab: 'profile',
      target: '[data-tour="settings-gear"]',
      title: 'Customize Your Experience',
      description: 'Customize language, theme, notifications and more! ⚙️',
      icon: <Settings className="h-4 w-4" />,
      position: 'left',
      spotlight: true,
    },
  ];

  // Filter steps for current tab
  const currentTabSteps = tourSteps.filter(step => step.tab === currentTab);
  const currentStepData = currentTabSteps[currentStep];

  // Calculate tooltip position based on target element
  const calculateTooltipPosition = (target: HTMLElement, position: string) => {
    const rect = target.getBoundingClientRect();
    const tooltipWidth = 300;
    const tooltipHeight = 150;
    
    let x = 0;
    let y = 0;
    
    switch (position) {
      case 'top':
        x = rect.left + rect.width / 2 - tooltipWidth / 2;
        y = rect.top - tooltipHeight - 20;
        break;
      case 'bottom':
        x = rect.left + rect.width / 2 - tooltipWidth / 2;
        y = rect.bottom + 20;
        break;
      case 'left':
        x = rect.left - tooltipWidth - 20;
        y = rect.top + rect.height / 2 - tooltipHeight / 2;
        break;
      case 'right':
        x = rect.right + 20;
        y = rect.top + rect.height / 2 - tooltipHeight / 2;
        break;
      case 'center':
        x = window.innerWidth / 2 - tooltipWidth / 2;
        y = window.innerHeight / 2 - tooltipHeight / 2;
        break;
    }
    
    // Ensure tooltip stays within viewport
    x = Math.max(20, Math.min(x, window.innerWidth - tooltipWidth - 20));
    y = Math.max(20, Math.min(y, window.innerHeight - tooltipHeight - 20));
    
    return { x, y };
  };

  // Find and highlight target element
  useEffect(() => {
    if (!isActive || !currentStepData) return;

    const target = document.querySelector(currentStepData.target) as HTMLElement;
    if (target) {
      setTargetElement(target);
      const position = calculateTooltipPosition(target, currentStepData.position);
      setTooltipPosition(position);
      setIsVisible(true);

      // Add spotlight effect
      if (currentStepData.spotlight) {
        target.style.position = 'relative';
        target.style.zIndex = '9999';
        target.classList.add('tour-spotlight');
      }

      // Auto-progress timer
      const timer = setTimeout(() => {
        handleNext();
      }, 4000);
      setAutoProgressTimer(timer);

      return () => {
        clearTimeout(timer);
        // Add null checks for cleanup
        if (target && target.classList) {
          target.classList.remove('tour-spotlight');
          target.style.position = '';
          target.style.zIndex = '';
        }
      };
    }
  }, [currentStep, currentStepData, isActive]);

  // Handle screen rotation and resize
  useEffect(() => {
    const handleResize = () => {
      if (targetElement && currentStepData) {
        const position = calculateTooltipPosition(targetElement, currentStepData.position);
        setTooltipPosition(position);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [targetElement, currentStepData]);

  // Clear auto-progress timer on user interaction
  const clearAutoProgress = () => {
    if (autoProgressTimer) {
      clearTimeout(autoProgressTimer);
      setAutoProgressTimer(null);
    }
  };

  const handleNext = () => {
    clearAutoProgress();
    
    if (currentStep < currentTabSteps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      // Check if this is the last tab
      const allTabs = ['home', 'food', 'shopping', 'messages', 'profile'];
      const currentTabIndex = allTabs.indexOf(currentTab);
      
      if (currentTabIndex < allTabs.length - 1) {
        // Move to next tab
        setCurrentStep(0);
        // The parent component should handle tab switching
      } else {
        // Tour complete
        handleComplete();
      }
    }
  };

  const handleComplete = () => {
    clearAutoProgress();
    setIsVisible(false);
    
    // Show completion celebration
    toast({
      title: "🎉 Tour Complete!",
      description: "You're all set! Start exploring inBonaire now.",
      duration: 3000,
    });
    
    onComplete();
  };

  const handleSkip = () => {
    clearAutoProgress();
    setIsVisible(false);
    onSkip();
  };

  const handleAction = () => {
    if (currentStepData?.action === 'click' && targetElement) {
      targetElement.click();
    }
    handleNext();
  };

  if (!isActive || !currentStepData || !isVisible) {
    return null;
  }

  return (
    <>
      {/* Backdrop Overlay */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9998]"
        style={{ pointerEvents: 'auto' }}
      />

      {/* Spotlight Circle for highlighted elements */}
      {currentStepData.spotlight && targetElement && (
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="fixed pointer-events-none z-[9999]"
          style={{
            left: targetElement.getBoundingClientRect().left - 10,
            top: targetElement.getBoundingClientRect().top - 10,
            width: targetElement.getBoundingClientRect().width + 20,
            height: targetElement.getBoundingClientRect().height + 20,
            borderRadius: '12px',
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.7)',
            border: '3px solid #f97316',
          }}
        >
          <motion.div
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-full h-full border-2 border-orange-400 rounded-lg"
          />
        </motion.div>
      )}

      {/* Tour Tooltip */}
      <motion.div
        ref={tourRef}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ duration: 0.3 }}
        className="fixed z-[10000] w-80"
        style={{
          left: tooltipPosition.x,
          top: tooltipPosition.y,
          pointerEvents: 'auto',
        }}
      >
        <Card className="bg-white dark:bg-gray-900 border-2 border-orange-500 shadow-2xl">
          <CardContent className="p-6">
            {/* Header */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-100 dark:bg-orange-900 rounded-lg">
                  {currentStepData.icon}
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
                    {currentStepData.title}
                  </h3>
                  <Badge variant="secondary" className="text-xs">
                    Step {currentStep + 1} of {currentTabSteps.length}
                  </Badge>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSkip}
                className="h-8 w-8 p-0 text-gray-500 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Description */}
            <p className="text-gray-700 dark:text-gray-300 mb-6 leading-relaxed">
              {currentStepData.description}
            </p>

            {/* Action Demonstration */}
            {currentStepData.action === 'swipe' && (
              <div className="mb-4 p-3 bg-orange-50 dark:bg-orange-950 rounded-lg">
                <div className="flex items-center gap-2 text-orange-700 dark:text-orange-300">
                  <motion.div
                    animate={{ x: [0, 20, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </motion.div>
                  <span className="text-sm font-medium">Try swiping left to right!</span>
                </div>
              </div>
            )}

            {/* Progress Bar */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-500">Progress</span>
                <span className="text-xs text-gray-500">
                  {Math.round(((currentStep + 1) / currentTabSteps.length) * 100)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${((currentStep + 1) / currentTabSteps.length) * 100}%` }}
                  transition={{ duration: 0.5 }}
                  className="bg-orange-500 h-2 rounded-full"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={handleSkip}
                className="text-gray-600 border-gray-300"
              >
                Skip Tour
              </Button>
              
              <div className="flex items-center gap-2">
                {currentStepData.action && (
                  <Button
                    onClick={handleAction}
                    className="bg-orange-500 hover:bg-orange-600 text-white"
                  >
                    {currentStepData.action === 'click' ? 'Try It' : 'Demo'}
                  </Button>
                )}
                <Button
                  onClick={handleNext}
                  className="bg-primary hover:bg-primary/90 text-white flex items-center gap-2"
                >
                  {currentStep === currentTabSteps.length - 1 ? (
                    <>
                      <CheckCircle className="h-4 w-4" />
                      Complete
                    </>
                  ) : (
                    <>
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Auto-progress indicator */}
            <div className="mt-3 text-center">
              <span className="text-xs text-gray-400">
                Auto-advancing in 4 seconds...
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Arrow pointer based on position */}
        {currentStepData.position !== 'center' && (
          <div
            className={cn(
              "absolute w-0 h-0 border-8",
              {
                "top-full left-1/2 transform -translate-x-1/2 border-l-transparent border-r-transparent border-b-transparent border-t-orange-500": currentStepData.position === 'top',
                "bottom-full left-1/2 transform -translate-x-1/2 border-l-transparent border-r-transparent border-t-transparent border-b-orange-500": currentStepData.position === 'bottom',
                "left-full top-1/2 transform -translate-y-1/2 border-t-transparent border-b-transparent border-l-transparent border-r-orange-500": currentStepData.position === 'left',
                "right-full top-1/2 transform -translate-y-1/2 border-t-transparent border-b-transparent border-r-transparent border-l-orange-500": currentStepData.position === 'right',
              }
            )}
          />
        )}
      </motion.div>

      {/* CSS for spotlight effect */}
      <style dangerouslySetInnerHTML={{
        __html: `
          .tour-spotlight {
            animation: tour-pulse 2s infinite;
          }
          
          @keyframes tour-pulse {
            0%, 100% { 
              transform: scale(1);
              box-shadow: 0 0 0 0 rgba(249, 115, 22, 0.7);
            }
            50% { 
              transform: scale(1.02);
              box-shadow: 0 0 0 10px rgba(249, 115, 22, 0.2);
            }
          }
        `
      }} />
    </>
  );
}