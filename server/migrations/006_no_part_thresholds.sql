-- Paying in parts no longer depends on the price: it is offered on every job set to more than one day.
DELETE FROM config_settings WHERE key = 'part_pay';
