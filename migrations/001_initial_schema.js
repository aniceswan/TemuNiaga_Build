exports.up = async function(knex: any) {
  await knex.schema

    .createTable('kopdes', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.string('name', 300).notNullable();
      t.string('village', 200).notNullable();
      t.string('district', 200);
      t.string('province', 200).notNullable();
      t.decimal('lat', 10, 7);
      t.decimal('lng', 10, 7);
      t.timestamp('registered_at').defaultTo(knex.fn.now());
      t.string('status', 20).defaultTo('active');
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('komoditas', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.string('name', 200).notNullable().unique();
      t.string('category', 50).notNullable();
      t.string('unit', 20).defaultTo('kg');
      t.string('price_source', 10).defaultTo('bps');
      t.integer('perishable_hours').defaultTo(0);
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('grades', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('komoditas_id').notNullable().references('id').inTable('komoditas');
      t.string('code', 5).notNullable();
      t.text('description');
      t.decimal('price_multiplier', 3, 2).defaultTo(1.00);
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.unique(['komoditas_id', 'code']);
    })

    .createTable('users', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.string('phone', 20).notNullable().unique();
      t.string('name', 200).notNullable();
      t.string('nik', 16).unique();
      t.string('role', 20).notNullable();
      t.uuid('kopdes_id').references('id').inTable('kopdes');
      t.string('password_hash', 255);
      t.string('verification_status', 20).defaultTo('pending');
      t.decimal('operator_reputation_score', 3, 2).defaultTo(1.00);
      t.string('payment_type', 10).defaultTo('standard');
      t.boolean('whatsapp_verified').defaultTo(false);
      t.timestamp('offline_since');
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
    })

    .createTable('stok', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('kopdes_id').notNullable().references('id').inTable('kopdes');
      t.uuid('farmer_id').notNullable().references('id').inTable('users');
      t.uuid('komoditas_id').notNullable().references('id').inTable('komoditas');
      t.string('grade', 5);
      t.decimal('quantity_kg', 12, 2);
      t.decimal('estimated_kg', 12, 2);
      t.string('grade_estimate', 5);
      t.decimal('unit_price_buy', 12, 2);
      t.decimal('unit_price_ref', 12, 2);
      t.string('status', 20).defaultTo('reported');
      t.text('notes');
      t.string('photo_url', 500);
      t.string('grade_photo_url', 500);
      t.integer('max_hold_days').defaultTo(14);
      t.timestamp('hold_expires_at');
      t.timestamp('reported_at').defaultTo(knex.fn.now());
      t.timestamp('graded_at');
      t.timestamp('paid_at');
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('rfq', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('buyer_id').notNullable().references('id').inTable('users');
      t.uuid('komoditas_id').notNullable().references('id').inTable('komoditas');
      t.string('grade_min', 5).defaultTo('B');
      t.decimal('moq_kg', 12, 2).notNullable();
      t.decimal('unit_price_offer', 12, 2).notNullable();
      t.date('deadline').notNullable();
      t.string('delivery_point', 300).notNullable();
      t.integer('radius_km').defaultTo(100);
      t.string('status', 20).defaultTo('open');
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('closed_at');
    })

    .createTable('po', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('rfq_id').references('id').inTable('rfq');
      t.uuid('buyer_id').notNullable().references('id').inTable('users');
      t.uuid('kopdes_id').notNullable().references('id').inTable('kopdes');
      t.uuid('komoditas_id').notNullable().references('id').inTable('komoditas');
      t.string('grade', 5).notNullable();
      t.decimal('quantity_kg', 12, 2).notNullable();
      t.decimal('unit_price', 12, 2).notNullable();
      t.decimal('total_price', 15, 2).notNullable();
      t.string('tolerance', 100);
      t.string('status', 20).defaultTo('draft');
      t.string('logistics_option', 20);
      t.text('logistics_detail');
      t.date('invoice_due_date');
      t.string('buyer_type', 10).defaultTo('standard');
      t.decimal('demurrage_cost', 15, 2);
      t.text('dispute_reason');
      t.timestamp('dispute_at');
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('confirmed_at');
      t.timestamp('prepared_at');
      t.timestamp('shipped_at');
      t.timestamp('delivered_at');
      t.timestamp('completed_at');
    })

    .createTable('po_items', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('po_id').notNullable().references('id').inTable('po').onDelete('CASCADE');
      t.uuid('stok_id').notNullable().references('id').inTable('stok');
      t.decimal('quantity_kg', 12, 2).notNullable();
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('disputes', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('po_id').notNullable().references('id').inTable('po');
      t.uuid('opened_by').notNullable().references('id').inTable('users');
      t.text('reason').notNullable();
      t.string('evidence_photo', 500);
      t.decimal('suggested_price', 12, 2);
      t.string('status', 20).defaultTo('opened');
      t.string('resolution', 20);
      t.uuid('resolved_by').references('id').inTable('users');
      t.timestamp('resolved_at');
      t.decimal('final_price', 12, 2);
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('payments', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.string('type', 30).notNullable();
      t.uuid('from_user_id').references('id').inTable('users');
      t.uuid('to_user_id').references('id').inTable('users');
      t.uuid('kopdes_id').references('id').inTable('kopdes');
      t.uuid('po_id').references('id').inTable('po');
      t.uuid('stok_id').references('id').inTable('stok');
      t.decimal('amount', 15, 2).notNullable();
      t.string('status', 20).defaultTo('pending');
      t.string('payment_method', 30);
      t.string('reference_id', 100);
      t.timestamp('completed_at');
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('shu', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('kopdes_id').notNullable().references('id').inTable('kopdes');
      t.uuid('farmer_id').notNullable().references('id').inTable('users');
      t.date('periode_start').notNullable();
      t.date('periode_end').notNullable();
      t.decimal('total_transaksi', 15, 2).defaultTo(0);
      t.decimal('total_shu', 15, 2).defaultTo(0);
      t.string('status', 20).defaultTo('calculated');
      t.timestamp('distributed_at');
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('price_cache', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('komoditas_id').notNullable().references('id').inTable('komoditas');
      t.string('region', 200).notNullable();
      t.string('source', 10).notNullable();
      t.decimal('price_per_unit', 12, 2).notNullable();
      t.decimal('price_range_low', 12, 2);
      t.decimal('price_range_high', 12, 2);
      t.boolean('is_estimate').defaultTo(false);
      t.date('data_date').notNullable();
      t.timestamp('fetched_at').defaultTo(knex.fn.now());
      t.unique(['komoditas_id', 'region', 'source', 'data_date']);
    })

    .createTable('whatsapp_sessions', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('kopdes_id').notNullable().references('id').inTable('kopdes').unique();
      t.jsonb('session_data');
      t.string('phone_number', 20).notNullable();
      t.string('status', 20).defaultTo('disconnected');
      t.text('last_qr');
      t.timestamp('qr_expires_at');
      t.timestamp('connected_at');
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('chat_logs', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('user_id').references('id').inTable('users');
      t.uuid('kopdes_id').references('id').inTable('kopdes');
      t.string('direction', 10).notNullable();
      t.string('message_type', 20).notNullable();
      t.text('content');
      t.string('intent', 50);
      t.decimal('confidence', 3, 2);
      t.boolean('resolved').defaultTo(false);
      t.timestamp('created_at').defaultTo(knex.fn.now());
    })

    .createTable('audit_log', (t: any) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.string('table_name', 50).notNullable();
      t.uuid('record_id').notNullable();
      t.string('action', 20).notNullable();
      t.jsonb('old_values');
      t.jsonb('new_values');
      t.uuid('changed_by').notNullable().references('id').inTable('users');
      t.timestamp('changed_at').defaultTo(knex.fn.now());
    });

  // Indexes
  await knex.schema.raw('CREATE INDEX idx_stok_status ON stok(status)');
  await knex.schema.raw('CREATE INDEX idx_stok_match ON stok(kopdes_id, komoditas_id, grade, status)');
  await knex.schema.raw('CREATE INDEX idx_po_status ON po(status)');
  await knex.schema.raw('CREATE INDEX idx_rfq_status ON rfq(status)');
  await knex.schema.raw('CREATE INDEX idx_price_cache_lookup ON price_cache(komoditas_id, region, data_date DESC)');
  await knex.schema.raw('CREATE INDEX idx_chat_logs_time ON chat_logs(created_at DESC)');
  await knex.schema.raw('CREATE INDEX idx_audit_log_table ON audit_log(table_name, record_id)');
  await knex.schema.raw('CREATE INDEX idx_audit_log_time ON audit_log(changed_at DESC)');
};

exports.down = async function(knex: any) {
  await knex.schema
    .dropTableIfExists('audit_log')
    .dropTableIfExists('chat_logs')
    .dropTableIfExists('whatsapp_sessions')
    .dropTableIfExists('price_cache')
    .dropTableIfExists('shu')
    .dropTableIfExists('payments')
    .dropTableIfExists('disputes')
    .dropTableIfExists('po_items')
    .dropTableIfExists('po')
    .dropTableIfExists('rfq')
    .dropTableIfExists('stok')
    .dropTableIfExists('users')
    .dropTableIfExists('grades')
    .dropTableIfExists('komoditas')
    .dropTableIfExists('kopdes');
};
