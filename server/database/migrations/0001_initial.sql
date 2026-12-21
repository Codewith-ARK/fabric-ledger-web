-- Execute explicitly once on the chosen Neon database. No destructive statements.
BEGIN;
CREATE SCHEMA fabric;
CREATE TABLE fabric.businesses (id text PRIMARY KEY, owner_id text NOT NULL UNIQUE, device_id text NOT NULL, sequence bigint NOT NULL DEFAULT 0 CHECK(sequence >= 0), initial_digest text NOT NULL, dashboard jsonb NOT NULL);
CREATE TABLE fabric.business_preferences (business_id text PRIMARY KEY REFERENCES fabric.businesses(id), id text NOT NULL CHECK(id='local'), business_name text NOT NULL, measurement_unit text NOT NULL CHECK(measurement_unit IN ('METER','YARD')), theme text NOT NULL CHECK(theme IN ('LIGHT','DARK','SYSTEM')), currency text NOT NULL CHECK(currency='PKR'), timezone text NOT NULL CHECK(timezone='Asia/Karachi'), updated_at timestamptz NOT NULL);
CREATE TABLE fabric.inventory_items (business_id text NOT NULL REFERENCES fabric.businesses(id),id text NOT NULL,name text NOT NULL,is_active boolean NOT NULL,created_at timestamptz NOT NULL,updated_at timestamptz NOT NULL,balance_um bigint NOT NULL DEFAULT 0 CHECK(balance_um BETWEEN -9007199254740991 AND 9007199254740991),PRIMARY KEY(business_id,id));
CREATE TABLE fabric.article_templates (business_id text NOT NULL REFERENCES fabric.businesses(id),id text NOT NULL,inventory_item_id text NOT NULL,name text NOT NULL,length_um bigint NOT NULL CHECK(length_um BETWEEN 1 AND 9007199254740991),is_active boolean NOT NULL,PRIMARY KEY(business_id,id),FOREIGN KEY(business_id,inventory_item_id) REFERENCES fabric.inventory_items(business_id,id));
CREATE INDEX articles_stock ON fabric.article_templates(business_id,inventory_item_id);
CREATE TABLE fabric.sales (business_id text NOT NULL REFERENCES fabric.businesses(id),id text NOT NULL,current_revision_id text NOT NULL,sold_at timestamptz NOT NULL,created_at timestamptz NOT NULL,updated_at timestamptz NOT NULL,PRIMARY KEY(business_id,id));
CREATE INDEX sales_date ON fabric.sales(business_id,sold_at);
CREATE TABLE fabric.sale_revisions (business_id text NOT NULL REFERENCES fabric.businesses(id),id text NOT NULL,sale_id text NOT NULL,revision_number bigint NOT NULL CHECK(revision_number>0),order_amount_minor bigint NOT NULL CHECK(order_amount_minor BETWEEN 0 AND 9007199254740991),discount_amount_minor bigint NOT NULL CHECK(discount_amount_minor BETWEEN 0 AND order_amount_minor),currency text NOT NULL CHECK(currency='PKR'),status text NOT NULL CHECK(status IN ('COMPLETED','CANCELLED')),created_at timestamptz NOT NULL,PRIMARY KEY(business_id,id),UNIQUE(business_id,sale_id,revision_number),UNIQUE(business_id,sale_id,id),FOREIGN KEY(business_id,sale_id) REFERENCES fabric.sales(business_id,id) DEFERRABLE INITIALLY DEFERRED);
ALTER TABLE fabric.sales ADD FOREIGN KEY(business_id,id,current_revision_id) REFERENCES fabric.sale_revisions(business_id,sale_id,id) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE fabric.sale_items (business_id text NOT NULL REFERENCES fabric.businesses(id),id text NOT NULL,revision_id text NOT NULL,template_id text,inventory_item_id text NOT NULL,article_name_snapshot text NOT NULL,length_um_snapshot bigint NOT NULL CHECK(length_um_snapshot BETWEEN 1 AND 9007199254740991),quantity bigint NOT NULL CHECK(quantity BETWEEN 1 AND 9007199254740991 AND (template_id IS NOT NULL OR quantity=1)),PRIMARY KEY(business_id,id),FOREIGN KEY(business_id,revision_id) REFERENCES fabric.sale_revisions(business_id,id),FOREIGN KEY(business_id,template_id) REFERENCES fabric.article_templates(business_id,id),FOREIGN KEY(business_id,inventory_item_id) REFERENCES fabric.inventory_items(business_id,id));
CREATE INDEX sale_items_revision ON fabric.sale_items(business_id,revision_id);
CREATE TABLE fabric.stock_movements (business_id text NOT NULL REFERENCES fabric.businesses(id),id text NOT NULL,inventory_item_id text NOT NULL,sale_revision_id text,type text NOT NULL CHECK(type IN ('OPENING','RESTOCK','ADJUSTMENT','SALE','RECONCILIATION','CANCELLATION')),delta_length_um bigint NOT NULL CHECK(delta_length_um<>0 AND delta_length_um BETWEEN -9007199254740991 AND 9007199254740991),operation_id text NOT NULL,created_at timestamptz NOT NULL,reason text,PRIMARY KEY(business_id,id),UNIQUE(business_id,operation_id,inventory_item_id),FOREIGN KEY(business_id,inventory_item_id) REFERENCES fabric.inventory_items(business_id,id),FOREIGN KEY(business_id,sale_revision_id) REFERENCES fabric.sale_revisions(business_id,id) DEFERRABLE INITIALLY DEFERRED);
CREATE INDEX movements_stock ON fabric.stock_movements(business_id,inventory_item_id);
CREATE TABLE fabric.processed_operations (business_id text NOT NULL REFERENCES fabric.businesses(id),seq bigint NOT NULL CHECK(seq>0),id text NOT NULL,digest text NOT NULL,PRIMARY KEY(business_id,seq),UNIQUE(business_id,id));
REVOKE ALL ON SCHEMA fabric FROM PUBLIC;
ALTER TABLE fabric.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE fabric.businesses FORCE ROW LEVEL SECURITY;
CREATE POLICY owner_scope ON fabric.businesses USING(owner_id=current_setting('fabric.owner_id',true)) WITH CHECK(owner_id=current_setting('fabric.owner_id',true));
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['business_preferences','inventory_items','article_templates','sales','sale_revisions','sale_items','stock_movements','processed_operations'] LOOP
 EXECUTE format('ALTER TABLE fabric.%I ENABLE ROW LEVEL SECURITY',tbl);
 EXECUTE format('ALTER TABLE fabric.%I FORCE ROW LEVEL SECURITY',tbl);
 EXECUTE format('CREATE POLICY tenant_scope ON fabric.%I USING (business_id=current_setting(''fabric.business_id'',true)) WITH CHECK (business_id=current_setting(''fabric.business_id'',true))',tbl);
 END LOOP;
END $$;
COMMIT;
