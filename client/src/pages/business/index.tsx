import React from "react";
import { Switch, Route } from "wouter";
import { ProtectedRoute } from "@/lib/protected-route";

import BusinessDashboard from "./business-dashboard";
import BusinessLogin from "./business-login";
import BusinessRegister from "./business-register";
import NotFound from "@/pages/not-found";

// Wrapper for all business routes that prevents the bottom navigation from showing
const BusinessApp: React.FC = () => {
  return (
    <Switch>
      <Route path="/business/dashboard" component={BusinessDashboard} />
      <Route path="/business/login" component={BusinessLogin} />
      <Route path="/business/register" component={BusinessRegister} />
      <Route component={NotFound} />
    </Switch>
  );
};

export default BusinessApp;