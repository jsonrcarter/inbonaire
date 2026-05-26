import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Gift, Copy, Check, Calendar, Building2, CreditCard, AlertCircle, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export type GiftCardStatus =
  | 'PENDING_ACCEPT'
  | 'ACTIVE'
  | 'PARTIALLY_REDEEMED'
  | 'EXHAUSTED'
  | 'FULLY_REDEEMED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface GiftCardData {
  id: number;
  code: string;
  denomination: string | number;
  balance: string | number;
  status: GiftCardStatus;
  businessName?: string;
  businessImageUrl?: string | null;
  backgroundImageUrl?: string | null;
  giftMessage?: string | null;
  expiresAt?: string | Date | null;
  isPurchaser?: boolean;
  isRecipient?: boolean;
  purchaserName?: string;
  recipientUserId?: number | null;
  templateRef?: number | null;
}

interface GiftCardProps {
  card: GiftCardData;
  onAccept?: (cardId: number) => void;
  onDecline?: (cardId: number) => void;
  onSendToFriend?: (card: GiftCardData) => void;
  showActions?: boolean;
  compact?: boolean;
  className?: string;
}

const STATUS_CONFIG: Record<GiftCardStatus, { label: string; color: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PENDING_ACCEPT: { label: 'Awaiting Acceptance', color: 'text-amber-600', variant: 'outline' },
  ACTIVE: { label: 'Active', color: 'text-green-600', variant: 'default' },
  PARTIALLY_REDEEMED: { label: 'Partially Used', color: 'text-blue-600', variant: 'secondary' },
  EXHAUSTED: { label: 'Exhausted', color: 'text-gray-500', variant: 'outline' },
  FULLY_REDEEMED: { label: 'Fully Redeemed', color: 'text-gray-500', variant: 'outline' },
  EXPIRED: { label: 'Expired', color: 'text-red-600', variant: 'destructive' },
  CANCELLED: { label: 'Cancelled', color: 'text-red-600', variant: 'destructive' },
};

const CARD_THEMES = [
  'from-violet-600 to-indigo-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-500',
  'from-teal-500 to-cyan-600',
  'from-emerald-500 to-green-600',
  'from-blue-500 to-sky-500',
];

function pickTheme(seed: string | number): string {
  const n = typeof seed === 'number' ? seed : seed.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return CARD_THEMES[n % CARD_THEMES.length];
}

export function GiftCardVisual({ card, compact = false }: { card: GiftCardData; compact?: boolean }) {
  const denomination = Number(card.denomination);
  const balance = Number(card.balance);
  const isPartial = balance < denomination && balance > 0;
  const theme = pickTheme(card.id);
  const expiryLabel = card.expiresAt
    ? new Date(card.expiresAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short' })
    : null;

  return (
    <div
      className={cn(
        'relative rounded-2xl overflow-hidden shadow-lg select-none',
        compact ? 'w-56 h-32' : 'w-full max-w-sm h-44',
      )}
      style={
        card.backgroundImageUrl
          ? { backgroundImage: `url(${card.backgroundImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
          : undefined
      }
    >
      {!card.backgroundImageUrl && (
        <div className={cn('absolute inset-0 bg-gradient-to-br', theme)} />
      )}
      {card.backgroundImageUrl && (
        <div className="absolute inset-0 bg-black/40" />
      )}

      <div className="relative z-10 flex flex-col justify-between h-full p-4 text-white">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <Gift className={cn('text-white/80', compact ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
              <span className={cn('font-semibold tracking-wide', compact ? 'text-xs' : 'text-sm')}>
                Gift Card
              </span>
            </div>
            {card.businessName && (
              <p className={cn('text-white/70 leading-none', compact ? 'text-[10px]' : 'text-xs')}>
                {card.businessName}
              </p>
            )}
          </div>
          <div className="text-right">
            <div className={cn('font-bold', compact ? 'text-lg' : 'text-2xl')}>
              ${balance.toFixed(2)}
            </div>
            {isPartial && (
              <div className={cn('text-white/60 line-through', compact ? 'text-[10px]' : 'text-xs')}>
                ${denomination.toFixed(2)}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <div className={cn('font-mono tracking-widest text-white/90', compact ? 'text-[10px]' : 'text-xs')}>
              {card.code}
            </div>
          </div>
          <div className="text-right">
            {expiryLabel && (
              <div className={cn('text-white/60', compact ? 'text-[9px]' : 'text-[10px]')}>
                EXP {expiryLabel}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function GiftCardItem({ card, onAccept, onDecline, onSendToFriend, showActions = true, compact = false, className }: GiftCardProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const statusCfg = STATUS_CONFIG[card.status] || STATUS_CONFIG.ACTIVE;
  const balance = Number(card.balance);
  const denomination = Number(card.denomination);

  const copyCode = () => {
    navigator.clipboard.writeText(card.code).catch(() => {});
    setCopied(true);
    toast({ title: 'Copied!', description: `Code ${card.code} copied to clipboard.` });
    setTimeout(() => setCopied(false), 2000);
  };

  const isUsable = card.status === 'ACTIVE' || card.status === 'PARTIALLY_REDEEMED';
  const isPending = card.status === 'PENDING_ACCEPT';

  if (compact) {
    return (
      <div className={cn('flex items-center gap-3 p-3 rounded-lg border bg-card', className)}>
        <GiftCardVisual card={card} compact />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold text-sm">{card.businessName || 'Gift Card'}</span>
            <Badge variant={statusCfg.variant} className="text-xs py-0">{statusCfg.label}</Badge>
          </div>
          <div className="text-2xl font-bold">${balance.toFixed(2)}</div>
          {balance < denomination && (
            <div className="text-xs text-muted-foreground">of ${denomination.toFixed(2)}</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardContent className="p-0">
        <div className="p-4">
          <GiftCardVisual card={card} />
        </div>

        <div className="px-4 pb-3 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-sm font-medium">{card.businessName || 'Gift Card'}</span>
              </div>
              <div className="flex items-center gap-2">
                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground font-mono">{card.code}</span>
                <button onClick={copyCode} className="text-muted-foreground hover:text-foreground transition-colors">
                  {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <div className="text-right">
              <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Balance:</span>
              <span className="font-bold text-lg">${balance.toFixed(2)}</span>
              {balance < denomination && (
                <span className="text-xs text-muted-foreground">/ ${denomination.toFixed(2)}</span>
              )}
            </div>
            {card.expiresAt && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                Exp. {new Date(card.expiresAt).toLocaleDateString(undefined, { year: '2-digit', month: 'short' })}
              </div>
            )}
          </div>

          {card.giftMessage && (
            <div className="text-xs italic text-muted-foreground border-l-2 border-muted pl-2">
              "{card.giftMessage}"
            </div>
          )}

          {isPending && card.isRecipient && (
            <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-md p-2">
              <Clock className="h-3.5 w-3.5 flex-shrink-0" />
              <span>Someone sent you this gift card. Accept to add it to your wallet.</span>
            </div>
          )}

          {isPending && card.isPurchaser && (
            <div className="flex items-center gap-1.5 text-xs text-blue-600 bg-blue-50 dark:bg-blue-950/30 rounded-md p-2">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
              <span>Waiting for recipient to accept this gift card.</span>
            </div>
          )}

          {showActions && (
            <div className="flex gap-2">
              {isPending && card.isRecipient && onAccept && (
                <Button size="sm" className="flex-1" onClick={() => onAccept(card.id)}>
                  Accept Gift
                </Button>
              )}
              {isPending && card.isRecipient && onDecline && (
                <Button size="sm" variant="outline" className="flex-1" onClick={() => onDecline(card.id)}>
                  Decline
                </Button>
              )}
              {isUsable && card.isPurchaser && onSendToFriend && !card.recipientUserId && (
                <Button size="sm" variant="outline" className="flex-1 gap-1.5" onClick={() => onSendToFriend(card)}>
                  <Gift className="h-3.5 w-3.5" />
                  Send as Gift
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
