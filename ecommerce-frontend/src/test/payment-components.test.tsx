import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { CheckoutSummary } from "../components/checkout/CheckoutSummary";
import { PaymentMethodSelector } from "../components/checkout/PaymentMethodSelector";
import { PaymentResult } from "../components/payments/PaymentResult";
import type { OrderDetail } from "../types/orders";
import type { PaymentDetail, PaymentProviderOption } from "../types/payment";

const providers: PaymentProviderOption[] = [
  { code: "RAZORPAY", enabled: true, supportedCurrencies: ["INR", "USD"] },
  { code: "STRIPE", enabled: false, supportedCurrencies: ["USD", "INR"] },
  { code: "PAYPAL", enabled: true, supportedCurrencies: ["USD", "EUR"] },
];

const mockPayment: PaymentDetail = {
  id: "pay-1",
  orderId: "ord-1",
  userId: "usr-1",
  provider: "RAZORPAY",
  providerOrderId: "order_rzp_1",
  providerPaymentId: "pay_rzp_1",
  providerSessionId: null,
  amount: "1500.00",
  currency: "INR",
  status: "CAPTURED",
  capturedAmount: "1500.00",
  refundedAmount: "0.00",
  failureCode: null,
  failureReason: null,
  authorizedAt: null,
  capturedAt: "2026-12-29T10:00:00.000Z",
  failedAt: null,
  createdAt: "2026-12-29T09:59:00.000Z",
  updatedAt: "2026-12-29T10:00:00.000Z",
  transactions: [],
  refunds: [],
  statusHistory: [],
};

const mockOrder: OrderDetail = {
  id: "ord-1",
  orderNumber: "ORD-2026-0001",
  status: "CONFIRMED",
  paymentStatus: "PAID",
  subtotal: "1400.00",
  discountAmount: "100.00",
  shippingAmount: "200.00",
  totalAmount: "1500.00",
  currency: "INR",
  cancelledAt: null,
  cancellationReason: null,
  items: [
    {
      id: "item-1",
      productId: "prod-1",
      productName: "Organic Coffee Beans",
      productImage: null,
      sku: "COF-1",
      unitPrice: "700.00",
      quantity: 2,
      subtotal: "1400.00",
    },
  ],
  shippingAddress: {
    type: "HOME",
    fullName: "Test User",
    phone: "9999999999",
    addressLine1: "123 Green Street",
    addressLine2: null,
    landmark: null,
    city: "Mumbai",
    state: "MH",
    country: "India",
    postalCode: "400001",
  },
  billingAddress: null,
  notes: null,
  statusHistory: [],
  createdAt: "2026-12-29T09:58:00.000Z",
  updatedAt: "2026-12-29T10:00:00.000Z",
};

describe("PaymentMethodSelector", () => {
  it("renders enabled/disabled states and respects currency support", () => {
    const onSelect = vi.fn();
    render(
      <PaymentMethodSelector
        currency="INR"
        error={null}
        isLoading={false}
        onRetry={vi.fn()}
        onSelectProvider={onSelect}
        providers={providers}
        selectedProvider="RAZORPAY"
      />,
    );

    expect(screen.getByText("Razorpay")).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("Unsupported currency")).toBeInTheDocument();

    const [razorpayRadio, stripeRadio, paypalRadio] = screen.getAllByRole("radio");
    expect(razorpayRadio).toBeEnabled();
    expect(stripeRadio).toBeDisabled();
    expect(paypalRadio).toBeDisabled();

    fireEvent.click(razorpayRadio!);
    expect(onSelect).toHaveBeenCalledTimes(0); // already checked
  });

  it("shows empty notice when no providers are enabled", () => {
    render(
      <PaymentMethodSelector
        currency="INR"
        error={null}
        isLoading={false}
        onRetry={vi.fn()}
        onSelectProvider={vi.fn()}
        providers={[
          { code: "STRIPE", enabled: false, supportedCurrencies: ["INR"] },
        ]}
        selectedProvider={null}
      />,
    );

    expect(
      screen.getByText(/No payment methods are currently available/i),
    ).toBeInTheDocument();
  });
});

describe("CheckoutSummary", () => {
  it("displays authoritative backend order breakdown", () => {
    render(
      <CheckoutSummary
        ctaLabel="Continue to Payment"
        order={mockOrder}
        showCta
      />,
    );

    expect(screen.getByText("Order #ORD-2026-0001")).toBeInTheDocument();
    expect(screen.getByText("Organic Coffee Beans")).toBeInTheDocument();
    expect(screen.getByText("Discount")).toBeInTheDocument();
    expect(screen.getByText("Shipping")).toBeInTheDocument();
    expect(screen.getByText("INR")).toBeInTheDocument();
  });
});

describe("PaymentResult", () => {
  it("renders confirmed success state with backend payment details", () => {
    render(
      <MemoryRouter>
        <PaymentResult
          order={mockOrder}
          payment={mockPayment}
          uiState="SUCCEEDED"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Payment confirmed")).toBeInTheDocument();
    expect(screen.getByText("ORD-2026-0001")).toBeInTheDocument();
    expect(screen.getByText("pay_rzp_1")).toBeInTheDocument();
    expect(screen.getByText("Razorpay")).toBeInTheDocument();
  });

  it("renders failure state with retry action", () => {
    const onRetry = vi.fn();
    render(
      <MemoryRouter>
        <PaymentResult
          errorMessage="Card declined"
          onRetry={onRetry}
          order={{ ...mockOrder, paymentStatus: "FAILED" }}
          payment={{ ...mockPayment, status: "FAILED" }}
          uiState="FAILED"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Payment not completed")).toBeInTheDocument();
    expect(screen.getByText("Card declined")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Retry Payment/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
