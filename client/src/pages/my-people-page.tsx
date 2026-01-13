import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, User, DollarSign, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface Client {
  id: number;
  fullName: string;
  email: string;
  walletBalance: string;
  totalSpent: number;
  orderCount: number;
  lastOrderAt: string;
}

export default function MyPeoplePage() {
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/business/top-clients"],
  });

  return (
    <div className="container max-w-7xl mx-auto p-4 pb-24">
      <h1 className="text-2xl font-bold mb-6">My People</h1>
      
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Chat Section */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="h-[500px] flex flex-col">
            <CardHeader className="border-b">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" />
                <CardTitle>Client Communications</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0 relative">
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground bg-muted/10">
                <div className="text-center">
                  <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>Select a client to start chatting</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Top Clients Section */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                <CardTitle>Top Clients</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <div className="space-y-4">
                  {Array.isArray(clients) && clients.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">No client data available yet</p>
                  ) : (
                    Array.isArray(clients) && clients.map((client) => (
                      <div key={client.id} className="p-4 border rounded-lg space-y-2">
                        <div className="flex justify-between items-start">
                          <p className="font-bold">{client.fullName}</p>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(client.lastOrderAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <DollarSign className="h-3 w-3" />
                            <span>Spent: ${client.totalSpent}</span>
                          </div>
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <ShoppingCart className="h-3 w-3" />
                            <span>Orders: {client.orderCount}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
