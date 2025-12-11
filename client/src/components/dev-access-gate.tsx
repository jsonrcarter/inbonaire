import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import logoImage from "@assets/inBonaire -05.png";
import defaultDesktopBackground from "@assets/ChatGPT_Image_Dec_5,_2025,_08_45_10_PM_1764964418082.jpg";
import defaultMobileBackground from "@assets/christmas_loading_mobile_1765293599000.png";

const DEV_PASSWORD = import.meta.env.VITE_DEV_ACCESS_CODE || "1134";
const SESSION_KEY = "inbonaire_dev_access";

interface DevAccessGateProps {
  children: React.ReactNode;
}

export function DevAccessGate({ children }: DevAccessGateProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [error, setError] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [dynamicBackground, setDynamicBackground] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Fetch dynamic background from API
  useEffect(() => {
    const fetchActiveBackground = async () => {
      try {
        const response = await fetch('/api/loading-backgrounds/active');
        if (response.ok) {
          const data = await response.json();
          if (data.url) {
            setDynamicBackground(data.url);
          }
        }
      } catch (error) {
        // Silently fall back to default backgrounds
        console.log('Using default loading background');
      }
    };
    
    fetchActiveBackground();
  }, []);

  useEffect(() => {
    const hasAccess = sessionStorage.getItem(SESSION_KEY);
    if (hasAccess === "true") {
      setIsAuthenticated(true);
    }
    setIsChecking(false);
  }, []);

  useEffect(() => {
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [isChecking]);

  const handleDigitChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    
    const newDigits = [...digits];
    newDigits[index] = value.slice(-1);
    setDigits(newDigits);
    setError(false);

    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    const enteredPassword = newDigits.join("");
    if (enteredPassword.length === 4) {
      if (enteredPassword === DEV_PASSWORD) {
        sessionStorage.setItem(SESSION_KEY, "true");
        setTimeout(() => setIsAuthenticated(true), 300);
      } else {
        setError(true);
        setDigits(["", "", "", ""]);
        setTimeout(() => inputRefs.current[0]?.focus(), 100);
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  if (isChecking) {
    return null;
  }

  if (isAuthenticated) {
    return <>{children}</>;
  }

  // Use dynamic background if available, otherwise fall back to defaults
  const backgroundImage = dynamicBackground || (isMobile ? defaultMobileBackground : defaultDesktopBackground);

  return (
    <div 
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      data-testid="dev-access-gate"
    >
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ 
          backgroundImage: `url(${backgroundImage})`,
          filter: 'blur(12px)',
          transform: 'scale(1.1)'
        }}
      />
      
      <div className="absolute inset-0 bg-black/35" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 flex flex-col items-center justify-center px-6"
      >
        <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 shadow-2xl border border-white/20 max-w-sm w-full">
          <div className="flex flex-col items-center space-y-6">
            <motion.img 
              src={logoImage} 
              alt="InBonaire Logo" 
              className="w-24 h-24 object-contain"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.3 }}
            />
            
            <div className="text-center">
              <h1 className="text-2xl font-bold text-white mb-2">Under Development</h1>
              <p className="text-white/70 text-sm">Enter access code to continue</p>
            </div>

            <div className="flex gap-3 justify-center">
              {digits.map((digit, index) => (
                <motion.input
                  key={index}
                  ref={(el) => { inputRefs.current[index] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className={`w-14 h-16 text-center text-2xl font-bold rounded-xl border-2 
                    bg-white/20 text-white placeholder-white/50
                    focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:border-transparent
                    transition-all duration-200
                    ${error ? 'border-red-400 animate-shake' : 'border-white/30'}`}
                  placeholder="•"
                  data-testid={`input-digit-${index}`}
                  animate={error ? { x: [-5, 5, -5, 5, 0] } : {}}
                  transition={{ duration: 0.3 }}
                />
              ))}
            </div>

            {error && (
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-red-300 text-sm"
              >
                Incorrect code. Please try again.
              </motion.p>
            )}

            <div className="flex items-center gap-2 mt-4">
              <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
              <span className="text-white/60 text-xs">Development Preview</span>
            </div>
          </div>
        </div>
      </motion.div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.3s ease-in-out;
        }
      `}</style>
    </div>
  );
}
