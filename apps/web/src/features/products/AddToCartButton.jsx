import { useAddToCart } from '../../hooks/useCart.js';
import { Button } from '../../components/ui/Button.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { CartIcon } from '../../components/ui/icons.jsx';
import { useCartDrawer } from '../cart/CartDrawerContext.jsx';

/**
 * @param {{ product: { id: string, name: string, stock: number }, quantity?: number,
 *   size?: 'sm'|'md'|'lg', block?: boolean, openDrawer?: boolean }} props
 */
export function AddToCartButton({
  product,
  quantity = 1,
  size = 'md',
  block = false,
  openDrawer = true,
}) {
  const add = useAddToCart();
  const toast = useToast();
  const { open } = useCartDrawer();
  const soldOut = product.stock <= 0;

  const onClick = () =>
    add.mutate(
      { productId: product.id, quantity },
      {
        onSuccess: () => {
          toast.success(`Added ${quantity} × ${product.name} to your cart`);
          if (openDrawer) open();
        },
      },
    );

  return (
    <Button
      size={size}
      block={block}
      onClick={onClick}
      loading={add.isPending}
      disabled={soldOut}
      aria-label={soldOut ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
      data-testid="add-to-cart"
    >
      {soldOut ? null : <CartIcon size={18} />}
      {soldOut ? 'Out of stock' : 'Add to cart'}
    </Button>
  );
}
