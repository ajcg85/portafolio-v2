-- Junta varias cuentas de una misma institucion en una sola, con su historial.
create function public.merge_accounts(p_from uuid[], p_to uuid) returns void language plpgsql security invoker set search_path = '' as $$
declare v_acc record; v_asset record; v_twin record; v_name text; v_n int; v_new uuid;
begin
  if p_to = any(p_from) or not exists (select 1 from public.accounts where id = p_to and kind in ('bolsa','fondo','ahorro','cripto')) then
    raise exception 'Cuenta no valida';
  end if;
  if (select count(*) from public.accounts where id = any(p_from) and kind in ('bolsa','fondo','ahorro','cripto')) <> cardinality(p_from) then
    raise exception 'Cuenta no encontrada';
  end if;
  for v_acc in select * from public.accounts where id = any(p_from) order by created_at loop
    -- Lo que no estaba desglosado se vuelve un activo, para no mezclarlo con el de la otra cuenta
    if exists (select 1 from public.transactions where account_id = v_acc.id and asset_id is null)
      or exists (select 1 from public.balance_snapshots where account_id = v_acc.id and asset_id is null) then
      insert into public.assets (account_id, name, asset_type, currency) values (v_acc.id, 'Sin desglosar ' || left(v_acc.id::text, 4), 'otro', v_acc.currency) returning id into v_new;
      update public.transactions set asset_id = v_new where account_id = v_acc.id and asset_id is null;
      update public.balance_snapshots set asset_id = v_new where account_id = v_acc.id and asset_id is null;
      update public.assets set name = 'Sin desglosar' where id = v_new
        and not exists (select 1 from public.assets where account_id in (v_acc.id, p_to) and asset_type = 'otro' and lower(name) = 'sin desglosar');
    end if;
    for v_asset in select * from public.assets where account_id = v_acc.id order by created_at loop
      select * into v_twin from public.assets where account_id = p_to and asset_type = v_asset.asset_type and lower(name) = lower(v_asset.name);
      if not found then
        update public.assets set account_id = p_to where id = v_asset.id;
      elsif v_asset.market in ('us','cripto') and v_twin.market = v_asset.market then
        -- La misma accion en las dos cuentas: se suman. Su valor sale del precio de mercado.
        if v_twin.currency <> v_asset.currency then
          raise exception using errcode = 'P0001', message = 'moneda:' || v_asset.name;
        end if;
        delete from public.balance_snapshots where asset_id = v_asset.id;
        update public.transactions set account_id = p_to, asset_id = v_twin.id,
          kind = case when kind = 'saldo_inicial' and amount is not null and quantity is not null then 'compra' else kind end
          where asset_id = v_asset.id;
        delete from public.assets where id = v_asset.id;
      else
        v_n := 2;
        loop
          v_name := left(v_asset.name, 76) || ' ' || v_n;
          exit when not exists (select 1 from public.assets where account_id in (p_to, v_acc.id) and asset_type = v_asset.asset_type and lower(name) = lower(v_name));
          v_n := v_n + 1;
        end loop;
        update public.assets set name = v_name, account_id = p_to where id = v_asset.id;
      end if;
    end loop;
    delete from public.accounts where id = v_acc.id;
  end loop;
end $$;
revoke execute on function public.merge_accounts from public, anon, authenticated;
grant execute on function public.merge_accounts to authenticated;
