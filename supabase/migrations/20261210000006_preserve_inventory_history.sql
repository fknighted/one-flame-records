-- Preserve the stock and sales history of retired menu items.
-- Restrictive foreign keys also protect concurrent sales and deliveries.

ALTER TABLE public.pos_stock_purchases
  DROP CONSTRAINT pos_stock_purchases_pos_item_id_fkey,
  ADD CONSTRAINT pos_stock_purchases_pos_item_id_fkey FOREIGN KEY (pos_item_id)
    REFERENCES public.pos_items(id) ON DELETE RESTRICT;

ALTER TABLE public.pos_items
  DROP CONSTRAINT pos_items_bottle_parent_id_fkey,
  ADD CONSTRAINT pos_items_bottle_parent_id_fkey FOREIGN KEY (bottle_parent_id)
    REFERENCES public.pos_items(id) ON DELETE RESTRICT;

ALTER TABLE public.pos_tab_items
  DROP CONSTRAINT pos_tab_items_pos_item_id_fkey,
  ADD CONSTRAINT pos_tab_items_pos_item_id_fkey FOREIGN KEY (pos_item_id)
    REFERENCES public.pos_items(id) ON DELETE RESTRICT;

ALTER TABLE public.pos_tab_items
  DROP CONSTRAINT pos_tab_items_stock_source_id_fkey,
  ADD CONSTRAINT pos_tab_items_stock_source_id_fkey FOREIGN KEY (stock_source_id)
    REFERENCES public.pos_items(id) ON DELETE RESTRICT;

ALTER TABLE public.pos_voids
  DROP CONSTRAINT pos_voids_pos_item_id_fkey,
  ADD CONSTRAINT pos_voids_pos_item_id_fkey FOREIGN KEY (pos_item_id)
    REFERENCES public.pos_items(id) ON DELETE RESTRICT;
