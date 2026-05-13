import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Router } from 'wouter';
import '@testing-library/jest-dom';
import MultiStepRegistration from '../components/multi-step-registration';
import { useAuth } from '../hooks/use-auth';

// Mock the auth hook
jest.mock('../hooks/use-auth', () => ({
  useAuth: jest.fn()
}));

// Mock the toast hook
jest.mock('../hooks/use-toast', () => ({
  useToast: () => ({
    toast: jest.fn()
  })
}));

// Mock the location hook  
jest.mock('../hooks/use-location', () => ({
  useLocation: () => ({
    currentLocation: {
      name: 'Bonaire',
      flag: '🇧🇶',
      coordinates: { lat: 12.1696, lng: -68.2904 },
      detectedViaGPS: false,
      timestamp: Date.now()
    }
  }),
  BONAIRE_LOCATION: {
    name: 'Bonaire',
    flag: '🇧🇶',
    country: 'Caribbean Netherlands',
    coordinates: { lat: 12.1696, lng: -68.2904 },
    timezone: 'America/Kralendijk'
  }
}));

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});

const TestWrapper = ({ children }: { children: React.ReactNode }) => {
  const queryClient = createTestQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        {children}
      </Router>
    </QueryClientProvider>
  );
};

describe('Business Registration', () => {
  const mockRegisterMutation = {
    mutateAsync: jest.fn(),
    isPending: false,
    isError: false,
    error: null,
  };

  beforeEach(() => {
    (useAuth as jest.Mock).mockReturnValue({
      registerMutation: mockRegisterMutation,
      user: null,
      isLoading: false,
    });
    mockRegisterMutation.mutateAsync.mockClear();
  });

  it('renders the business registration form correctly', () => {
    render(
      <TestWrapper>
        <MultiStepRegistration
          isOpen={true}
          onClose={jest.fn()}
          accountType="business"
        />
      </TestWrapper>
    );

    expect(screen.getByText('Business Account Registration')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
    expect(screen.getByText('Basic Information')).toBeInTheDocument();
  });

  it('allows filling in required fields and proceeding through steps', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <MultiStepRegistration
          isOpen={true}
          onClose={jest.fn()}
          accountType="business"
        />
      </TestWrapper>
    );

    // Step 1: Basic Information
    await user.click(screen.getByRole('button', { name: /generate/i }));
    await user.type(screen.getByPlaceholderText('johndoe'), 'testbusiness');
    await user.type(screen.getByPlaceholderText('john@example.com'), 'test@business.com');
    await user.type(screen.getAllByPlaceholderText('••••••••')[0], 'password123');
    await user.type(screen.getAllByPlaceholderText('••••••••')[1], 'password123');
    
    // Proceed to Step 2
    await user.click(screen.getByRole('button', { name: /next/i }));
    
    await waitFor(() => {
      expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
      expect(screen.getByText('Personal Details')).toBeInTheDocument();
    });

    // Step 2: Personal Details
    await user.type(screen.getByPlaceholderText('John Doe'), 'Test Business Owner');
    await user.type(screen.getByPlaceholderText('+1234567890'), '+5999876543');
    
    const dateInput = screen.getByDisplayValue('') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '1990-01-01' } });
    
    await user.click(screen.getByLabelText('Male'));
    await user.click(screen.getByLabelText('English'));
    await user.click(screen.getByLabelText('Light'));
    
    // Proceed to Step 3
    await user.click(screen.getByRole('button', { name: /next/i }));
    
    await waitFor(() => {
      expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();
      expect(screen.getByText('Business Information')).toBeInTheDocument();
    });

    // Step 3: Business Information
    await user.type(screen.getByPlaceholderText('Your Business Name'), 'Test Restaurant');
    await user.click(screen.getByLabelText('Restaurant'));
    await user.type(screen.getByPlaceholderText('Describe your business, services, and what makes you special...'), 'A great test restaurant serving amazing food');
    await user.type(screen.getByPlaceholderText('Full business address including street, city, postal code'), '123 Test Street, Kralendijk, Bonaire');
    await user.type(screen.getAllByPlaceholderText('+1234567890')[1], '+5999123456');
    
    // Proceed to Step 4  
    await user.click(screen.getByRole('button', { name: /next/i }));
    
    await waitFor(() => {
      expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
      expect(screen.getByText('Preferences & Agreements')).toBeInTheDocument();
    });

    // Step 4: Final agreements
    await user.click(screen.getByLabelText(/I accept the.*Terms and Conditions/i));
    await user.click(screen.getByLabelText(/I accept the.*Privacy Policy/i));
    
    // Submit the form
    await user.click(screen.getByRole('button', { name: /create account/i }));
    
    await waitFor(() => {
      expect(mockRegisterMutation.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'testbusiness',
          email: 'test@business.com',
          fullName: 'Test Business Owner',
          businessName: 'Test Restaurant',
          businessType: 'RESTAURANT',
          role: 'BUSINESS'
        })
      );
    });
  });

  it('shows success message on successful registration', async () => {
    const user = userEvent.setup();
    mockRegisterMutation.mutateAsync.mockResolvedValueOnce({});
    
    const onCloseMock = jest.fn();
    
    render(
      <TestWrapper>
        <MultiStepRegistration
          isOpen={true}
          onClose={onCloseMock}
          accountType="business"
        />
      </TestWrapper>
    );

    // Fill out all steps quickly (minimal required fields)
    // Step 1
    await user.click(screen.getByRole('button', { name: /generate/i }));
    await user.type(screen.getByPlaceholderText('johndoe'), 'quicktest');
    await user.type(screen.getByPlaceholderText('john@example.com'), 'quick@test.com');
    await user.type(screen.getAllByPlaceholderText('••••••••')[0], 'test123');
    await user.type(screen.getAllByPlaceholderText('••••••••')[1], 'test123');
    await user.click(screen.getByRole('button', { name: /next/i }));
    
    // Step 2
    await waitFor(() => screen.getByPlaceholderText('John Doe'));
    await user.type(screen.getByPlaceholderText('John Doe'), 'Quick Test');
    await user.type(screen.getByPlaceholderText('+1234567890'), '+5999000000');
    const dateInput = screen.getByDisplayValue('') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '1985-05-15' } });
    await user.click(screen.getByLabelText('Female'));
    await user.click(screen.getByRole('button', { name: /next/i }));
    
    // Step 3 
    await waitFor(() => screen.getByPlaceholderText('Your Business Name'));
    await user.type(screen.getByPlaceholderText('Your Business Name'), 'Quick Shop');
    await user.click(screen.getByLabelText('Shop'));
    await user.type(screen.getAllByRole('textbox')[2], 'A quick test shop');
    await user.type(screen.getAllByRole('textbox')[3], '456 Quick Ave, Bonaire');
    await user.type(screen.getAllByPlaceholderText('+1234567890')[1], '+5999111111');
    await user.click(screen.getByRole('button', { name: /next/i }));
    
    // Step 4
    await waitFor(() => screen.getByLabelText(/Terms and Conditions/i));
    await user.click(screen.getByLabelText(/Terms and Conditions/i));
    await user.click(screen.getByLabelText(/Privacy Policy/i));
    await user.click(screen.getByRole('button', { name: /create account/i }));
    
    await waitFor(() => {
      expect(mockRegisterMutation.mutateAsync).toHaveBeenCalled();
      expect(onCloseMock).toHaveBeenCalled();
    });
  });

  it('handles form validation errors properly', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <MultiStepRegistration
          isOpen={true}
          onClose={jest.fn()}
          accountType="business"
        />
      </TestWrapper>
    );

    // Try to proceed without filling required fields
    await user.click(screen.getByRole('button', { name: /next/i }));
    
    // Should show validation errors
    await waitFor(() => {
      expect(screen.getByText(/ID must be exactly 6 digits/i)).toBeInTheDocument();
    });
  });
});