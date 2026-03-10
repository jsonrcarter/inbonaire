import { Share2, Copy, Check, Facebook, MessageCircle } from 'lucide-react';
import { SiX, SiWhatsapp } from 'react-icons/si';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';

interface ProductShareButtonProps {
  productName: string;
  businessName?: string;
  url?: string;
  imageUrl?: string;
  className?: string;
  variant?: 'icon' | 'button';
}

export function ProductShareButton({
  productName,
  businessName,
  url,
  imageUrl,
  className,
  variant = 'icon'
}: ProductShareButtonProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  
  const shareUrl = url || window.location.href;
  const shareText = businessName 
    ? `Check out ${productName} from ${businessName} on inBonaire!`
    : `Check out ${productName} on inBonaire!`;
  
  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: productName,
          text: shareText,
          url: shareUrl
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error('Error sharing:', err);
        }
      }
    }
  };
  
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: t('toasts.copiedToClipboard', 'Link copied!'), description: t('businessProfile.share', 'Share it with your friends') });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({ title: t('common.error', 'Failed to copy'), variant: "destructive" });
    }
  };
  
  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(`${shareText}\n${shareUrl}`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };
  
  const handleFacebookShare = () => {
    const encodedUrl = encodeURIComponent(shareUrl);
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, '_blank');
  };
  
  const handleTwitterShare = () => {
    const text = encodeURIComponent(shareText);
    const encodedUrl = encodeURIComponent(shareUrl);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodedUrl}`, '_blank');
  };
  
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    return (
      <Button
        variant="ghost"
        size={variant === 'icon' ? 'icon' : 'sm'}
        className={className}
        onClick={handleNativeShare}
      >
        <Share2 className="h-4 w-4" />
        {variant === 'button' && <span className="ml-2">{t('businessProfile.share', 'Share')}</span>}
      </Button>
    );
  }
  
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={variant === 'icon' ? 'icon' : 'sm'}
          className={className}
        >
          <Share2 className="h-4 w-4" />
          {variant === 'button' && <span className="ml-2">{t('businessProfile.share', 'Share')}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={handleCopyLink}>
          {copied ? <Check className="h-4 w-4 mr-2 text-green-500" /> : <Copy className="h-4 w-4 mr-2" />}
          {copied ? t('toasts.copiedToClipboard', 'Copied!') : t('businessProfile.share', 'Copy Link')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleWhatsAppShare}>
          <SiWhatsapp className="h-4 w-4 mr-2 text-green-500" />
          WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleFacebookShare}>
          <Facebook className="h-4 w-4 mr-2 text-blue-600" />
          Facebook
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleTwitterShare}>
          <SiX className="h-4 w-4 mr-2" />
          X (Twitter)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
