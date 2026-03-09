import { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, HeartHandshake, Construction, Calendar, Rocket } from "lucide-react";

interface CRPTabContentProps {
  businessAccount: any;
}

export function CRPTabContent({ businessAccount }: CRPTabContentProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  
  return (
    <Card className="border-primary/20 bg-card/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              Customer Relationship Program (CRP)
              <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
                <Construction className="h-3 w-3 mr-1" />
                Feature in Development
              </Badge>
            </CardTitle>
            <CardDescription>
              Manage your loyalty programs, promotions, and customer engagement tools
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="relative overflow-hidden rounded-xl border-2 border-dashed border-primary/20 p-8 bg-muted/30">
          <div className="absolute top-0 right-0 p-4">
            <Badge variant="outline" className="bg-background/50 backdrop-blur-sm border-primary/20">
              Target Release: Q2 2024
            </Badge>
          </div>
          
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="p-4 rounded-full bg-primary/10">
              <Rocket className="h-10 w-10 text-primary animate-pulse" />
            </div>
            <div className="max-w-md">
              <h3 className="text-xl font-bold text-foreground">Next-Gen Loyalty is Coming</h3>
              <p className="text-sm text-muted-foreground mt-2">
                We're building a powerful, integrated loyalty engine for inBonaire businesses. 
                Drive repeat visits and reward your most valuable customers automatically.
              </p>
            </div>
            
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <Badge variant="secondary" className="px-3 py-1">Points Engine</Badge>
              <Badge variant="secondary" className="px-3 py-1">Tiered Rewards</Badge>
              <Badge variant="secondary" className="px-3 py-1">Smart Coupons</Badge>
              <Badge variant="secondary" className="px-3 py-1">Auto-Marketing</Badge>
            </div>

            <Button disabled className="mt-4 bg-muted text-muted-foreground border-border">
              Coming Soon
            </Button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg border bg-card space-y-3">
            <div className="flex items-center gap-2 font-medium">
              <Calendar className="h-4 w-4 text-primary" />
              <h4>Development Roadmap</h4>
            </div>
            <ul className="text-xs space-y-3">
              <li className="flex gap-2">
                <span className="flex-shrink-0 w-4 h-4 rounded-full bg-green-500/20 text-green-600 flex items-center justify-center text-[10px] font-bold">✓</span>
                <span className="text-muted-foreground"><strong className="text-foreground">Phase 1:</strong> Schema design & Core Architecture (Complete)</span>
              </li>
              <li className="flex gap-2">
                <span className="flex-shrink-0 w-4 h-4 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[10px] font-bold">2</span>
                <span className="text-muted-foreground"><strong className="text-foreground">Phase 2:</strong> Points & Digital Punch Cards (In Progress)</span>
              </li>
              <li className="flex gap-2">
                <span className="flex-shrink-0 w-4 h-4 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[10px] font-bold">3</span>
                <span className="text-muted-foreground"><strong className="text-foreground">Phase 3:</strong> Automated Customer Segmentation (Pending)</span>
              </li>
            </ul>
          </div>

          <div className="p-4 rounded-lg border bg-card space-y-3">
            <div className="flex items-center gap-2 font-medium">
              <HeartHandshake className="h-4 w-4 text-primary" />
              <h4>Preview CRP Features</h4>
            </div>
            <div className="space-y-2">
              <div className="p-2 bg-muted/50 rounded border border-border/50 text-xs">
                <strong>Dynamic Tiers:</strong> Gold, Silver, and Bronze membership levels with unique perks.
              </div>
              <div className="p-2 bg-muted/50 rounded border border-border/50 text-xs">
                <strong>Smart Notifications:</strong> Trigger offers based on customer purchase history.
              </div>
              <div className="p-2 bg-muted/50 rounded border border-border/50 text-xs">
                <strong>Omnichannel Points:</strong> Earn points on the web and in-person at your POS.
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}