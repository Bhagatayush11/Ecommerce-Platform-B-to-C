import type { OrderSummary } from "../../types/orders";
import { OrderCard } from "./OrderCard";

interface OrderListProps {
  orders: OrderSummary[];
}

export function OrderList({ orders }: OrderListProps) {
  return (
    <div className="flex flex-col gap-4">
      {orders.map((order) => (
        <OrderCard key={order.id} order={order} />
      ))}
    </div>
  );
}
