import type { CartItem as CartItemType } from "../../types/cart";
import { CartItem } from "./CartItem";

interface CartItemListProps {
  items: CartItemType[];
  updatingProductId: string | null;
  removingProductId: string | null;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}

export function CartItemList({
  items,
  updatingProductId,
  removingProductId,
  onUpdateQuantity,
  onRemove,
}: CartItemListProps) {
  return (
    <div aria-label="Cart items" className="flex flex-col gap-4" role="list">
      {items.map((item) => (
        <div key={item.id} role="listitem">
          <CartItem
            isRemoving={removingProductId === item.productId}
            isUpdating={updatingProductId === item.productId}
            item={item}
            onRemove={onRemove}
            onUpdateQuantity={onUpdateQuantity}
          />
        </div>
      ))}
    </div>
  );
}
