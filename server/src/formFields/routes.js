import express from 'express';
import { acceptsSameOrigin } from '../request.js';
import { defaultFormFields, serializeFormField, validateFormFieldsPayload } from './schema.js';

export function createFormFieldsRouter(database) {
  const router = express.Router({ mergeParams: true });

  router.get('/', async (request, response) => {
    const { rows: [event] } = await database.query(
      'SELECT id, title, slug, status FROM events WHERE id = $1 AND organization_id = $2',
      [request.params.id, response.locals.organization.id],
    );
    if (!event) return response.status(404).json({ message: 'Event not found.' });

    const { rows } = await database.query(
      `SELECT id, label, field_key, type, required, options, validation_rules, sort_order
       FROM form_fields
       WHERE event_id = $1
       ORDER BY sort_order ASC, id`,
      [event.id],
    );

    const isDefault = rows.length === 0;
    return response.json({
      event,
      isDefault,
      fields: isDefault ? defaultFormFields() : rows.map(serializeFormField),
    });
  });

  router.put('/', acceptsSameOrigin, express.json({ limit: '64kb' }), async (request, response) => {
    const { rows: [event] } = await database.query(
      'SELECT id FROM events WHERE id = $1 AND organization_id = $2',
      [request.params.id, response.locals.organization.id],
    );
    if (!event) return response.status(404).json({ message: 'Event not found.' });

    const { error, fields } = validateFormFieldsPayload(request.body?.fields);
    if (error) {
      return response.status(400).json({ message: error });
    }

    const client = await database.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM form_fields WHERE event_id = $1', [event.id]);

      const inserted = [];
      for (const field of fields) {
        const { rows: [saved] } = await client.query(
          `INSERT INTO form_fields (
             event_id, label, field_key, type, required, options, validation_rules, sort_order
           ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)
           RETURNING id, label, field_key, type, required, options, validation_rules, sort_order`,
          [
            event.id,
            field.label,
            field.fieldKey,
            field.type,
            field.required,
            JSON.stringify(field.options),
            JSON.stringify(field.validationRules),
            field.order,
          ],
        );
        inserted.push(serializeFormField(saved));
      }

      await client.query('COMMIT');
      return response.json({ isDefault: false, fields: inserted });
    } catch (failure) {
      await client.query('ROLLBACK');
      throw failure;
    } finally {
      client.release();
    }
  });

  return router;
}
