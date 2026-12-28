-- Una sola cuenta por persona e institucion. Afore, retiro y seguros van aparte.
create unique index accounts_una_por_institucion on public.accounts (user_id, institution_id)
  where kind in ('bolsa','fondo','ahorro','cripto') and institution_id is not null;
