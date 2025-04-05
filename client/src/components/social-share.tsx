import { useState } from "react";
import { Facebook, Twitter, Linkedin, Share2, X, Link2, Copy, Check } from "lucide-react";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export interface SocialShareProps {
  title: string;
  description?: string;
  imageUrl?: string;
  url: string;
  variant?: "icon" | "button";
  className?: string;
}

export function SocialShare({ 
  title, 
  description = "", 
  imageUrl = "", 
  url,
  variant = "icon",
  className = ""
}: SocialShareProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  
  // Ensure URL is absolute
  const shareUrl = url.startsWith('http') ? url : `${window.location.origin}${url}`;
  
  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "The link has been copied to your clipboard",
      });
      
      // Reset copied state after 2 seconds
      setTimeout(() => setCopied(false), 2000);
    });
  };
  
  const openShareWindow = (url: string) => {
    window.open(url, '_blank', 'width=600,height=400');
  };
  
  const shareToFacebook = () => {
    openShareWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`);
  };
  
  const shareToTwitter = () => {
    openShareWindow(`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(shareUrl)}`);
  };
  
  const shareToLinkedIn = () => {
    openShareWindow(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`);
  };
  
  // Use native share if available (mobile devices)
  const shareNative = () => {
    if (navigator.share) {
      navigator.share({
        title,
        text: description,
        url: shareUrl,
      })
      .catch((error) => console.log('Error sharing', error));
    }
  };
  
  // Check if native sharing is available
  const canUseNativeShare = typeof navigator !== 'undefined' && !!navigator.share;
  
  if (variant === "button") {
    return (
      <Button 
        variant="outline" 
        onClick={canUseNativeShare ? shareNative : undefined}
        className={className}
      >
        {canUseNativeShare ? (
          <>
            <Share2 className="h-4 w-4 mr-2" />
            Share
          </>
        ) : (
          <Dialog>
            <DialogTrigger asChild>
              <div className="flex items-center">
                <Share2 className="h-4 w-4 mr-2" />
                Share
              </div>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Share {title}</DialogTitle>
                <DialogClose className="absolute right-4 top-4">
                  <X className="h-4 w-4" />
                </DialogClose>
              </DialogHeader>
              <div className="flex flex-col space-y-3 py-4">
                <div className="flex justify-around">
                  <Button variant="outline" size="icon" onClick={shareToFacebook}>
                    <Facebook className="h-5 w-5 text-blue-600" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={shareToTwitter}>
                    <Twitter className="h-5 w-5 text-blue-400" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={shareToLinkedIn}>
                    <Linkedin className="h-5 w-5 text-blue-800" />
                  </Button>
                </div>
                <div className="flex mt-3 space-x-2">
                  <div className="flex-1 border rounded-md px-3 py-2 text-sm truncate">
                    {shareUrl}
                  </div>
                  <Button variant="outline" size="icon" onClick={handleCopyLink}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </Button>
    );
  }
  
  // Icon variant
  return (
    <div className={`inline-flex ${className}`}>
      {canUseNativeShare ? (
        <Button variant="ghost" size="icon" onClick={shareNative}>
          <Share2 className="h-5 w-5" />
        </Button>
      ) : (
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon">
              <Share2 className="h-5 w-5" />
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Share {title}</DialogTitle>
              <DialogClose className="absolute right-4 top-4">
                <X className="h-4 w-4" />
              </DialogClose>
            </DialogHeader>
            <div className="flex flex-col space-y-3 py-4">
              <div className="flex justify-around">
                <Button variant="outline" size="icon" onClick={shareToFacebook}>
                  <Facebook className="h-5 w-5 text-blue-600" />
                </Button>
                <Button variant="outline" size="icon" onClick={shareToTwitter}>
                  <Twitter className="h-5 w-5 text-blue-400" />
                </Button>
                <Button variant="outline" size="icon" onClick={shareToLinkedIn}>
                  <Linkedin className="h-5 w-5 text-blue-800" />
                </Button>
              </div>
              <div className="flex mt-3 space-x-2">
                <div className="flex-1 border rounded-md px-3 py-2 text-sm truncate">
                  {shareUrl}
                </div>
                <Button variant="outline" size="icon" onClick={handleCopyLink}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}