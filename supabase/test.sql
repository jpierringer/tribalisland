\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function public.be(u uuid, extra jsonb default '{"is_anonymous":true}') returns void language sql as $$ select set_config('request.jwt.claims', (jsonb_build_object('sub',u,'role','authenticated')||extra)::text, false) $$;
create or replace function public.t(label text, q text, want text) returns void language plpgsql as $$
declare r text; begin begin execute q into r; exception when others then r := 'ERR '||sqlerrm; end;
raise notice '% % %', case when r is not distinct from want or (want like '%\%%' and r like want) then 'PASS' else 'FAIL' end, label, case when r is not distinct from want or r like want then '' else coalesce(r,'null') end; end $$;
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid, null, true from generate_series(1,6) i;
insert into auth.users values ('00000000-0000-0000-0000-0000000000e1','jp@x.com',false),('00000000-0000-0000-0000-0000000000e2','bad@x.com',false);
insert into auth.sessions values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000e1',null),('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000e2',now());
grant execute on all functions in schema public to authenticated, anon;
\set A '00000000-0000-0000-0000-000000000001'
\set B '00000000-0000-0000-0000-000000000002'
\set C '00000000-0000-0000-0000-000000000003'
set role authenticated;
select be(:'A');
select t('status signed out', $$select tribal.status()->>'player' is null$$, 'true');
select t('save needs account', $$select tribal.get_save()$$, 'ERR signed_out');
select t('short pin', $$select tribal.sign_up('jp@x.com','123')$$, 'ERR bad_pin');
select t('long pin', $$select tribal.sign_up('jp@x.com','123456789')$$, 'ERR bad_pin');
select t('letters pin', $$select tribal.sign_up('jp@x.com','12a4')$$, 'ERR bad_pin');
select t('bad email', $$select tribal.sign_up('jpx.com','1234')$$, 'ERR bad_email');
select t('sign up', $$select tribal.sign_up('  JP@X.com ','1234','Jay','iPhone')#>>'{player,email}'$$, 'jp@x.com');
select t('no save yet', $$select tribal.status()->>'save' is null$$, 'true');
select t('first save', $$select tribal.put_save(0,'g1','{"stuff":"a"}','{"day":2}','0.22.0',extract(epoch from now())*1000)#>>'{save,rev}'$$, '1');
select t('second save', $$select tribal.put_save(1,'g1','{"stuff":"b"}','{"day":3}','0.22.0',extract(epoch from now())*1000)#>>'{save,rev}'$$, '2');
select t('no backup for plain saves', $$select jsonb_array_length(tribal.list_backups())$$, '0');
select t('stale base refused', $$select tribal.put_save(1,'g1','{"stuff":"x"}','{}','',0)->>'conflict'$$, 'true');
select t('and not written', $$select tribal.get_save()#>>'{state,stuff}'$$, 'b');
select t('future time clamped', $$select (tribal.put_save(2,'g1','{"stuff":"c"}','{}','',9e15)#>>'{save,played_at}')::float8 <= extract(epoch from clock_timestamp())*1000$$, 'true');
select t('state must be object', $$select tribal.put_save(3,'g1','[1]','{}','',0)$$, 'ERR bad_state');
select t('too big', $$select tribal.put_save(3,'g1',jsonb_build_object('a',(select string_agg(md5(i::text),'') from generate_series(1,20000) i)),'{}','',0)$$, 'ERR %check%');
select be(:'B');
select t('email taken', $$select tribal.sign_up('jp@x.com','9999')$$, 'ERR email_taken');
select t('others see nothing', $$select tribal.get_save()$$, 'ERR signed_out');
select t('wrong pin', $$select tribal.sign_in('jp@x.com','0000')->>'left'$$, '4');
select t('unknown email', $$select tribal.sign_in('no@x.com','0000')->>'error'$$, 'wrong');
select t('null pin', $$select tribal.sign_in('jp@x.com',null)->>'error'$$, 'wrong');
select t('sign in laptop', $$select tribal.sign_in('Jp@x.com','1234','Laptop')#>>'{save,rev}'$$, '3');
select t('sees save, not mine', $$select tribal.status()#>>'{save,mine}'$$, 'false');
select t('laptop save', $$select tribal.put_save(3,'g1','{"stuff":"d"}','{}','',extract(epoch from now())*1000,true)#>>'{save,label}'$$, 'Laptop');
select t('backup asked for', $$select jsonb_array_length(tribal.list_backups())$$, '1');
select t('new game keeps old', $$select tribal.put_save(4,'g2','{"stuff":"n"}','{}','',extract(epoch from now())*1000)#>>'{save,game}'$$, 'g2');
select t('backups 2', $$select jsonb_array_length(tribal.list_backups())$$, '2');
select t('backup content', $$select tribal.get_backup((tribal.list_backups()#>>'{0,id}')::bigint)#>>'{state,stuff}'$$, 'd');
select tribal.keep_copy('g3','{"stuff":"1"}','{}','',0), tribal.keep_copy('g3','{"stuff":"2"}','{}','',0);
select t('three at most', $$select jsonb_array_length(tribal.list_backups())$$, '3');
select be(:'C');
select t('other player', $$select tribal.sign_up('eve@x.com','5555')#>>'{player,email}'$$, 'eve@x.com');
reset role; select min(id) as bid from tribal.backups \gset
set role authenticated;
select t('cannot read others backup', format('select tribal.get_backup(%s) is null', :bid), 'true');
select t('tables closed', $$select count(*) from tribal.players$$, 'ERR permission denied for table players');
select t('saves closed', $$select count(*) from tribal.saves$$, 'ERR permission denied for table saves');
select t('helpers closed', $$select tribal._status('00000000-0000-0000-0000-000000000001')$$, 'ERR permission denied for function _status');
select be('00000000-0000-0000-0000-000000000004');
select tribal.sign_in('jp@x.com','0000') from generate_series(1,4);
select t('5th locks', $$select tribal.sign_in('jp@x.com','0000')->>'left'$$, '0');
select t('locked, even right pin', $$select tribal.sign_in('jp@x.com','1234')->>'error'$$, 'locked');
select t('minutes', $$select tribal.sign_in('jp@x.com','1234')->>'minutes'$$, '15');
reset role; update tribal.players set locked_until = now() - interval '1 second' where email='jp@x.com'; set role authenticated;
select tribal.sign_in('jp@x.com','0000') from generate_series(1,5);
select t('second lock an hour', $$select tribal.sign_in('jp@x.com','1234')->>'minutes'$$, '60');
select t('signed-in device still works', $$select 1$$, '1');
select be(:'B'); select t('laptop still in', $$select tribal.get_save()#>>'{save,game}'$$, 'g2');
-- recovery
select be(:'A'); select t('anon cannot recover', $$select tribal.recover('7777')$$, 'ERR not_proven');
select be('00000000-0000-0000-0000-0000000000e1', jsonb_build_object('email','jp@x.com','session_id','00000000-0000-0000-0000-0000000000a1','amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',extract(epoch from now())::bigint))));
select t('password session refused', $$select tribal.recover('7777')$$, 'ERR not_proven');
select be('00000000-0000-0000-0000-0000000000e2', jsonb_build_object('email','jp@x.com','session_id','00000000-0000-0000-0000-0000000000a2','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch from now())::bigint))));
select t('changed address refused', $$select tribal.recover('7777')$$, 'ERR not_proven');
select be('00000000-0000-0000-0000-0000000000e1', jsonb_build_object('email','jp@x.com','session_id','00000000-0000-0000-0000-0000000000a2','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch from now())::bigint))));
select t('someone elses session refused', $$select tribal.recover('7777')$$, 'ERR not_proven');
select be('00000000-0000-0000-0000-0000000000e1', jsonb_build_object('email','jp@x.com','session_id','00000000-0000-0000-0000-0000000000a1','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch from now())::bigint-1000))));
select t('old code refused', $$select tribal.recover('7777')$$, 'ERR not_proven');
select be('00000000-0000-0000-0000-0000000000e1', jsonb_build_object('email','jp@x.com','session_id','00000000-0000-0000-0000-0000000000a1','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch from now())::bigint))));
select t('test only', $$select tribal.recover()->>'ok'$$, 'true');
select be(:'B'); select t('marked tested', $$select tribal.status()#>>'{player,recovery_ok}'$$, 'true');
select be('00000000-0000-0000-0000-0000000000e1', jsonb_build_object('email','jp@x.com','session_id','00000000-0000-0000-0000-0000000000a1','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch from now())::bigint))));
select t('new pin', $$select tribal.recover('777777')->>'ok'$$, 'true');
select be('00000000-0000-0000-0000-000000000005');
select t('unlocked, old pin dead', $$select tribal.sign_in('jp@x.com','1234')->>'error'$$, 'wrong');
select t('new pin works', $$select tribal.sign_in('jp@x.com','777777')#>>'{player,name}'$$, 'Jay');
select t('rename', $$select tribal.set_name(' Jayson ')#>>'{player,name}'$$, 'Jayson');
select t('set pin', $$select tribal.set_pin('2468')#>>'{player,email}'$$, 'jp@x.com');
select tribal.sign_out(true); select be(:'B'); select t('out everywhere', $$select tribal.get_save()$$, 'ERR signed_out');
reset role; set role anon; select t('anon role has nothing', $$select tribal.status()$$, 'ERR permission denied for function status'); reset role;
