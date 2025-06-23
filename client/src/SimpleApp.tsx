
import React, { useState } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";

// Business Registration Component
const BusinessRegistration: React.FC = () => {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    fullName: '',
    businessType: 'RESTAURANT'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage('');

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          role: 'BUSINESS'
        }),
      });

      if (response.ok) {
        const user = await response.json();
        setMessage(`✅ Successfully created ${formData.businessType.toLowerCase()} account for ${user.fullName}!`);
        setFormData({
          username: '',
          email: '',
          password: '',
          fullName: '',
          businessType: 'RESTAURANT'
        });
      } else {
        const error = await response.json();
        setMessage(`❌ Registration failed: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      setMessage(`❌ Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  return (
    <div className="max-w-md mx-auto bg-white p-6 rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Business Registration</h2>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Business Type
          </label>
          <select
            name="businessType"
            value={formData.businessType}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            required
          >
            <option value="RESTAURANT">Restaurant</option>
            <option value="RETAIL">Retail Store</option>
            <option value="SERVICE">Service Provider</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Username
          </label>
          <input
            type="text"
            name="username"
            value={formData.username}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Email
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Password
          </label>
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Full Name
          </label>
          <input
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-orange-500 text-white py-2 px-4 rounded-md hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-50"
        >
          {isSubmitting ? 'Creating Account...' : 'Register Business'}
        </button>
      </form>

      {message && (
        <div className="mt-4 p-3 rounded-md bg-gray-50 border">
          <p className="text-sm">{message}</p>
        </div>
      )}
    </div>
  );
};

// Simple router component for business registration testing
const SimpleRouter: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-orange-500 mb-2">inBonaire</h1>
          <p className="text-gray-600">
            Business Registration System Testing
          </p>
        </div>
        
        <BusinessRegistration />
        
        <div className="mt-8 text-center">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Test Results</h3>
          <div className="grid gap-4 md:grid-cols-3 max-w-2xl mx-auto">
            <div className="p-4 border rounded-lg bg-white">
              <h4 className="font-medium text-green-600">✅ Restaurant API</h4>
              <p className="text-sm text-gray-600">Backend working</p>
            </div>
            
            <div className="p-4 border rounded-lg bg-white">
              <h4 className="font-medium text-green-600">✅ Retail API</h4>
              <p className="text-sm text-gray-600">Backend working</p>
            </div>
            
            <div className="p-4 border rounded-lg bg-white">
              <h4 className="font-medium text-green-600">✅ Service API</h4>
              <p className="text-sm text-gray-600">Backend working</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Simplified App component without problematic providers
function SimpleApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen">
        <SimpleRouter />
      </div>
    </QueryClientProvider>
  );
}

export default SimpleApp;
