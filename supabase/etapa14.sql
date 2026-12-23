-- Formigueiro: etapa 14 (equipes de até 10 pessoas, missão da semana, recados prontos e filtro de nomes).
-- Rode DEPOIS das etapas 8, 9 e 13 (e de novo, se um dia rodar a 8 ou a 9 outra vez: esta troca add_points, send_life, claim_extra e clean_name). Pode repetir sem problema.

-- ---------- filtro de nomes (o mesmo está em equipe.js: mude os dois juntos) ----------
create or replace function public.name_ok(t text) returns boolean language plpgsql immutable set search_path = '' as $$
declare s text; j text;
begin
  if coalesce(t, '') ~ '\d{5,}' or t ~* '(www|http|\.com|\.br)' then return false; end if;      -- telefone e endereço de site
  s := translate(lower(translate(coalesce(t, ''), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'AAAAAEEEEIIIIOOOOOUUUUCN')), 'áàâãäéèêëíìîïóòôõöúùûüçñ0134578@$!|', 'aaaaaeeeeiiiiooooouuuucnoieastbasii');
  s := ' ' || btrim(regexp_replace(s, '[^a-z]+', ' ', 'g')) || ' ';
  -- palavras inteiras
  if s ~ ' (c+u+|c+u+s|c+u+z+a+o+|p+u+t+[ao]+s?|p+u+t+i+n+h+a+s?|p+a+u+|r+o+l+a+s?|p+i+c+a+s?|b+o+s+t+a+s?|m+e+r+d+a+s?|c+o+r+n+o+s?|s+e+x+o+|s+e+x+y*|p+o+r+n+o*|n+a+z+i+s?|r+a+p+e+|b+u+n+d+a+s?|t+e+t+a+s?|p+e+n+i+s|v+a+g+i+n+a+|x+a+n+a+|g+o+z+[aoe]+i?|t+e+s+a+o+|f+d+p+|p+q+p+|v+s+f+|v+t+n+c+|t+n+c+|k+r+l+|c+r+l+|p+c+c+|c+v+|d+i+c+k+|c+o+c+k+|a+s+s+|c+u+n+t+|b+i+x+a+s?|b+i+c+h+a+s?|t+r+a+v+e+c+o+s?|s+a+p+a+t+a+o+) ' then return false; end if;
  -- em qualquer lugar, mesmo com espaço, ponto ou letra repetida no meio
  j := regexp_replace(replace(s, ' ', ''), '(deputad|computa|disputa|reputa|amputa|imputa|esmerald)', '', 'g');
  return j !~ '([ck]+a+r+a+l+h+|p+o+r+r+a+|b+u+[csz]+e+t+|v+i+a+d+[aeiou]+|f+o+d+[aeiou]+|f+u+d+e+r+|a+r+r+o+m+b+a+d|p+i+r+o+[ck]+|x+o+x+o+t+|x+e+r+e+[ck]+|e+s+t+u+p+r|h+i+t+l+e+r|n+a+z+i+s+t|n+i+g+g+|f+u+c+k|b+i+t+c+h|p+u+n+h+e+t|b+o+q+u+e+t|s+i+r+i+r+i+[ck]|p+e+d+o+f+i+l|p+u+t+a+r+i|p+u+t+a+|f+i+l+h+o+d+a+p|c+u+z+a+o|c+u+z+i+n+h|c+a+c+e+t+e|p+o+r+n+o+|p+r+o+s+t+i+t|v+a+g+a+b+u+n+d|d+e+s+g+r+a+[cs]+a+d|r+e+t+a+r+d+a+d|m+o+n+g+o+l+o+i+d|c+o+c+a+i+n|m+a+c+o+n+h|s+u+i+c+i+d|r+a+c+i+s+t|m+e+r+d+a+)';
end $$;
create or replace function public.clean_name(t text) returns text language sql immutable set search_path = '' as $$
  select case when public.name_ok(t) then s else 'Formiga' end
  from (select left(btrim(regexp_replace(regexp_replace(coalesce(t, ''), '[^[:alnum:] ._-]', '', 'g'), '\s+', ' ', 'g')), 14) as s) x
$$;

-- ---------- tabelas ----------
create table if not exists public.level_info (level int primary key, bl int not null, cor int[] not null);      -- blocos e caixas de cada cor da fase
create table if not exists public.teams (
  id bigint generated always as identity primary key, name text not null, crest int not null default 0, code text not null unique,
  owner uuid references public.players(id) on delete set null, maker uuid references public.players(id) on delete set null,
  week date not null, alive boolean not null default true, created_at timestamptz not null default now()
);
create unique index if not exists teams_name on public.teams (lower(name)) where alive;
create table if not exists public.team_members (
  player uuid primary key references public.players(id) on delete cascade, team bigint not null references public.teams(id) on delete cascade,
  week date not null, at timestamptz not null default now()
);
create index if not exists team_members_team on public.team_members (team);
create table if not exists public.team_weeks (
  team bigint not null references public.teams(id) on delete cascade, week date not null, total int not null default 0, hit int not null default 0, primary key (team, week)
);
create table if not exists public.team_help (
  week date not null, team bigint not null references public.teams(id) on delete cascade, player uuid not null references public.players(id) on delete cascade,
  wins int not null default 0, n int not null default 0, ok boolean not null, primary key (week, team, player)
);
create index if not exists team_help_player on public.team_help (player, week);
create table if not exists public.team_got (week date not null, player uuid not null references public.players(id) on delete cascade, got int not null default 0, primary key (week, player));
create table if not exists public.team_msgs (
  id bigint generated always as identity primary key, team bigint not null references public.teams(id) on delete cascade,
  player uuid references public.players(id) on delete cascade, kind int not null, at timestamptz not null default now()
);
create index if not exists team_msgs_team on public.team_msgs (team, id desc);
create table if not exists public.team_bans (team bigint not null references public.teams(id) on delete cascade, player uuid not null references public.players(id) on delete cascade, primary key (team, player));
do $$ declare t text; begin
  foreach t in array array['level_info','teams','team_members','team_weeks','team_help','team_got','team_msgs','team_bans'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
-- gerado do próprio jogo (1000 fases). Refazer se os desenhos das fases mudarem
insert into public.level_info (level, bl, cor)
select o, b, array[substr(x.c0, o::int * 2 - 1, 2)::int, substr(x.c1, o::int * 2 - 1, 2)::int, substr(x.c2, o::int * 2 - 1, 2)::int, substr(x.c3, o::int * 2 - 1, 2)::int, substr(x.c4, o::int * 2 - 1, 2)::int, substr(x.c5, o::int * 2 - 1, 2)::int]
from unnest(array[272,351,286,547,428,396,416,613,491,622,413,660,573,688,627,527,659,629,807,602,752,840,1064,958,758,720,887,678,609,660,844,1107,769,708,579,1054,611,903,708,740,582,736,753,714,696,644,691,728,894,663,615,657,950,837,707,620,710,675,862,845,765,1001,663,887,656,893,711,640,702,674,724,714,542,696,940,857,625,1077,721,933,651,983,1131,679,587,1175,919,640,757,778,895,1124,1161,853,718,712,679,674,679,790,707,701,653,1146,641,757,1182,540,972,724,708,753,646,644,720,1204,679,1234,940,1075,744,761,772,645,712,737,903,764,1189,622,755,676,702,634,619,727,678,728,1249,659,791,699,663,876,884,676,1029,701,698,544,802,820,696,935,677,566,737,836,779,699,702,824,811,642,699,602,919,887,1013,1011,645,1313,818,709,679,934,1158,521,762,1100,755,995,1008,637,702,810,1158,644,546,794,1138,763,934,740,1179,780,933,781,763,720,648,821,673,1220,539,756,888,788,1189,820,971,870,834,593,674,948,700,651,1220,759,614,796,1274,712,1064,699,1077,786,815,1042,833,1161,732,978,1016,654,708,992,1004,882,858,735,912,673,1274,1274,724,586,750,1068,999,755,1073,724,1066,696,1013,912,1189,583,972,750,622,520,752,674,639,795,761,790,837,1204,1146,733,789,1274,755,1307,570,676,688,892,607,1376,684,708,673,674,637,766,896,822,859,1038,610,723,956,712,816,808,642,548,643,823,588,1336,850,794,824,1430,846,647,1300,688,561,931,679,678,1274,998,768,788,933,1136,699,881,791,877,657,713,510,1094,754,681,889,644,872,953,732,1381,1131,1024,635,718,932,1024,779,648,854,733,1056,674,718,1213,721,639,648,710,725,1200,1324,1012,744,935,1100,877,764,741,766,1380,672,615,1274,1080,740,933,868,673,1040,865,758,702,712,702,793,653,640,743,1100,708,735,1131,976,720,932,1196,643,1216,1135,722,1220,500,1138,1274,712,711,755,1500,702,897,931,672,699,1420,690,956,767,1088,702,1430,548,712,909,725,716,645,752,1261,793,726,932,645,674,904,1250,795,631,1336,944,561,539,894,707,982,980,720,782,1212,785,962,674,755,909,560,640,1376,1267,756,1050,708,642,755,1267,1251,880,956,676,731,942,1218,685,582,932,814,812,1275,866,704,774,1108,676,1196,712,837,817,724,958,1010,748,677,645,934,733,823,1239,1430,631,1336,1336,1419,640,932,699,826,751,1267,1218,932,1262,675,730,645,520,684,1108,1587,674,943,665,1381,823,1239,847,660,750,702,1460,852,674,1274,1460,956,727,1362,788,635,647,845,1376,1500,1239,1043,732,1425,668,867,808,1352,1467,993,1200,771,708,702,694,778,1038,820,730,1352,1239,1496,634,1260,1576,701,977,956,896,786,1250,1016,1317,673,724,699,909,1472,713,805,605,964,734,796,749,1260,1042,712,932,849,1336,1090,729,1336,997,675,700,856,1220,861,1299,892,1456,1352,699,1108,764,1205,790,802,1014,654,699,1220,1446,1341,676,1024,1234,864,1336,1033,1575,791,1345,1600,1336,750,989,988,741,888,956,892,1108,699,1260,840,700,851,1065,1228,725,611,1381,1419,711,1274,643,1313,674,864,750,752,1300,593,744,708,1310,646,956,773,1576,614,942,828,699,954,1220,669,773,1277,566,750,1116,948,676,932,940,708,888,1028,892,641,869,662,668,973,753,760,762,854,841,953,799,858,1052,637,987,1376,1419,727,876,712,1300,627,617,1336,539,890,1090,649,712,804,723,992,1052,603,933,1274,756,1345,892,676,781,761,1220,751,1560,883,715,642,1395,1058,909,1068,674,980,583,708,709,1425,1336,956,707,1161,1575,692,1381,699,814,838,639,825,518,1239,996,720,674,890,992,665,1281,689,876,725,1218,538,958,520,704,1161,1362,837,909,672,907,1370,713,673,989,866,832,1274,717,708,804,956,649,972,702,1276,803,693,1345,896,849,1260,850,570,717,1472,544,841,755,673,1425,713,1416,956,767,1130,729,755,793,954,643,774,952,699,1345,702,1313,875,1336,1411,688,932,738,746,963,673,640,1213,785,510,934,932,664,996,691,1336,956,543,732,771,824,932,810,832,523,1239,644,1587,744,678,647,679,909,778,999,1018,673,1380,803,722,717,643,956,699,650,783,1220,1500,674,674,1376,1336,812,786,1336,755,696,752,1228,646,828,1064,726,679,1600,1262,522,1508,1239,981,755,1313,932,956,972,641,1274,539,990,774,1275,852,720,723,659,788,1184,861,646,518,642,762,820,833,784,920,626,755,1239,984,699,544,1220,1109,1313,606,801,1084,1472,552,647,1108,909,520,819,1376,1336,672,922,720,1002,1352,696,646,1092,702,831,725,674,1336,690,1456,729,964,752,1239,610,674,1275,1218,1274,837,1508,933,719,674,761,874,679,643,1107,1026,724,526,764,707,823,1000,645,806,679,1228,730,961,1239,520,763,912,1030,1336,1200,1228,704,932]) with ordinality t(b, o), (select '00000002020019090318190318031304202410050911132232162107036113310922140303302000041109161200250106422200001406102203130714072439100619210305111004040815003606020939241100112403132219010203410710081305251717161033031320141208330622081800020507040212231721330100290601173703181908140817092606113504321114220621182436000322010224171603100029191515010926210808275131020307120025050642042319001501210022230120130031021426282945241107111710052200140326080108110012032113091822101543050100000608110211002802130111260007001601192116251805091800252204025114050135000802021924041015070400191202220002063234040307021213002317112617380009223905091002190026081415271801180336050009010114030021183002001002001709060039253112031312200028152807240300090430240006030900270219130003232208041803242200160632251402122516121332010807281211061403181445090617025220242209420021260517001811240008300600021314200628020408102919100004090206060821171000190000021814010017200003064003042202012205090621002629021804011707210506121500233410153805090121160037160410251725221208041405241808281600201003041410132523381317040909010103091021280232351736132408031917110503021107171729061300152605070000300010012106000034160409042616061107223022250613120208210437033204044222180208390739280803143522012300182501280007080216300051230200000614002302080216210021211129010217000406192808281512022025310006000015121800110709090608212123000502090128161603200405133315250317153336110127082727230102001227121845222808040602101620110824040314082405060029170224171006023015031900291710291204343200040326202422070719061603001534040739070834040711082021350214041909030017110701101619000546110139121513000513111007002018160406034403011901151000031710101701291521000628090729080639160011151806050600220307174610180600181013130437142912361010050116060215170810131200150938060201330216191515061209044210241608151409011502120511180936001818021704001301013103042207040919321402092707052706042110251303330707302002160728180020031405151605051208001900222419' c0,
  '00030803001405020800002318000400070507040001020206000502180620070001260703000106021321000615000830050012080019210001133403100401191800190208130021001900070000150600000108030018220000130206000409200207020511091400220124000010041800271303332604280516000900000607070500191322070008240418101023140411013106210801130016300800002304020204141508002004061906081219080100030110001816210708130814001625070515002006051002040402030004220920170116131231003610040400210000200410272308030009170327102511091308021130160506001418020012040802000207102116060318010711021100022603060215011800113319010015071609170401160006290604191600000604051802000300022104100406070001122703000702103422111902002608010507200307041242001904032402160801001506000902030600050302021905063516260000330800001731052120000013000000130023070003140002060600090025041512011304180514041202020017101412144723152919041303020418422011000200050201000701052512261209330523220133092307041800030910060421010010031721130119170803270400210016150205010304151804031335060005152200220014151521060209090905140834130019020009003406190605002604000003130429030811002603084100001406030114010922051132050411151203200113321015111218071008000106060500070100000417110517220501011505241100141904110012190104101200080400050830082301020634180128000304000304051302021922162200130306051000131902000000090501071100040903040000250605220017301502101021052702070803060327211500202600021511000714240020000210240400172100000904061927081312090814120525280019080109310714200617270215072308001200002604102014142700120737020512020030020901163007050010060206073000280000061204060805351908010700040301030700002700230324064212110811050012120501060011230306004011002012070701122000060023060224270508170320003405001000151407050204001500032812020000012804103120050013021215000019144104111407180014002418002912031231142102130007230934060013001315110804171726112405150500080621242044230305310000150029081101002309141426162507251208001410090106002922001000042025070001100524190908340610000006' c1,
  '00000223060010050910110606242003202010200906300709051001170005090210000517050815041410021005251000031019092506070901081006011907061403010019160901180802060908130009042810021304030509033200170913051408090600021005040528030818000502010507001210062001100201001723090301110603081401132006000117060306000100120807150820040612030602280718091112010620371310000400000316251210231702030422110108161103010401060102030106141604280505160802090110011703030015130207010112000713000106180700071700112103090410050200101915071407111104021013030205060122060300240502020302040700110801420003070201000213000310090309001007130610150203141004010505220311021021151010181306000517060809191101150309060009081000010002140040040007040211010817100917262203082400181613010109001007111200031802050506010307242207050705060212111709151209072016052806050024060110010704060426070708020108030036000104120206092117080517070611010601032304240404010905052808011306162601010000191433000329260001061902011600050508101411040200173704161419030106080208040311000216010801100302011932060421000502101102202506021007051905170002040203010511060221080009030202000209361606111701051205041603090206011121050609010700071401020800270800000100001100042200010202091011220503000611230702100204261214050609070305030511191301240704031628080004131203070701030409080514040705040101021009001117251714181709132114010009071700000108030100201806141612380900011110030607163610063217130404111400050010101516190529080601100601012001001111020713070115082308010900140909050130030815030707090703081521042508071316081200003707000503082505080613061510021110200009221212010107150806131502372922260704111808080402061313104000070625060803010605080813071401030801060707090002173807000910000308170011031209071009011004090124010510070506010008130601161602031504030700000303001005010902210926010202060703000506000907260405001039090200050220010006100107270601080308000106131919050018051801130705180013010704080204001108161209080307020020061616072306021612190800012500000533090707' c2,
  '00000003030006022101070612010714030502251614101209010907110004170005071608150217080005090411050805040008011706000024110307271301050109001712020301040003070001040609060007140014010013080200180302020201010303240001070001030209060701050026051204091300020207020311021415090803090221170702150006090007000005070005050003060916030610010819020410040006110302000302060200083505002007141000091006160106080900010701001903170817000000021112030608120404000004050601271100050700070507080102010009080023031902010507011413012204010013210909120319010000042900050402320202130408010012002102090404030000060112030002040007080005060100201215000037010000200310000714051303150506080203020702130015120010050000020700030600241500020120000902020702020603021116051004010614271406120306000602020207060414010202020202080004070603030002100716001405081006021303060719050300040604020004000901060302061014010021020108021316101104080415050902001200081904020000000008140600241407051208020710000400300100030214000005000103051214003404210507120204150119150102051000112402000804050708061206000003030906150000081108020501010313060510052407150302020304122808010104070100040718200000002401020205001001001803000517050206122020071107050502081200001004010204000700050002081830090101000406070800002604220002050601040117070516150809141901021900090216080502061201150008041400110714040003040500021111000517021816020007081305080516031200070504050017010100010108000108110200011102020200030105000000000522110208020119090900050906090314010602041200000106101100030300010332110025042116000100180707000407011108020300080502111210240022030000041400080606050210071311070103070800020700120000111500120005020204052200020000160110020625000016020622080009192300020105020400130202091309031100021326040210042205050308240000260506030100000101030014020934180002382604050019140008130502080407041401000411080505000002000200000003091813000307040503020206011403000603130105060102010413022612030003190030001607110204001406010102110202100005130228020401030308080308001207' c3,
  '00000000010000080016000000030000070701000006000300090019000000012300150000010003000000142100002511030800000000001800000006000000000608000000001627000900000303000007170935050500130000010008000015001508000826040003001412120000110016001000000008000000160033161800000012000605000007000000000006000000211200000100000800000300000000000400001300180007000000140000000004001400050000010900000000141505000000110100010700000000001508000306000010080000001400000000000000000900000000000000020005000000000000010500000004000000030012000000000000000024021500000016001211120028010000000000050000230014000802000000001100000003150000000017001300000926070011000600000021000100001200040104000000000000140025073000150000000001020310040310140000000000000000000000000002000000000100030000130000000000010002071413000900000800000011340000000000000001000000000300000004120000001202000000000000000600002000000004001300000008090601001000180100000000000022000009010533000000000000102506000001000000051600190400011001010012020314200000000001010800000100001500000000000000000000000001110000010300200000002216000015001400000300090000001200000000090000080010000000000000000300000001260000000007000017080000000020000404010420180000200000000000190000160025000000000400021100001400000508000200000005040019000000000000000000001700000015120000000316080000000000171614000600000000000000060000260000001500150010000000000400040029000000000025000000000000140000000800130000000000000300001701000704001000070000000000000001000000000000000000072700000000000114120014000000030022000000000000060400190000000200000015000000000022001004000500000000000000010508200013001000000000011500000000000000000018000000162201000005180000250000160002130000000000000000000200000000000100000006050700002200211013120000000000080009020000000000070000161000000017000000000502000000000000070001000000190000000001110300000003000017060000360000000009100000030000260000000800000000000200000000010000000007000000000005000203080000010000001500002301000004000000250000140000' c4,
  '03000101090300020219000300020000020003030005000723070300110007061816001122061608180000000100080007100020330327062522001201000006150110020503011800131815080203251600000300031000030915190925001609010512001000000900182800121100000006040005130504001104000207030008010113000200012602000400000500080032000808002601030700140500160601121705001100080201020200001113010300050001080000021103110300000001100806110106220507000113010708000301010400130916171204011409001725030005000719001107182512130000391301220311120400061401290409190200061911010400020416150114100101270806023201090118020114122207172317020000172200010610011822001008000600040005040000070701010504000109120503150108101412170415040010000126000300000900030000120500002607000032060319000015111007060007071813000224000007040009101811160900010403100512061801001203051208270005143000080600170100000209010500060900240001080606100600040310130509052433100000000109030214000404012007092319181307000201081921040009110022050618080103020009070618010008130000030016000600000005033032001500000001200201120006091800000601080001000727000005021500000109120711100902000519000200000913000618140000110300022305000619011710190015061723053012130201040604070211060100000106180014030006002619030700141006000016090005010317100002070000200100000400170800000312060003050505200117220102050308000501051406290201080730040119140408021500020001020511120021000006000513000701130100210030040105040000200000000017000210050700040200100000110000002200030103011104201017240803140705070408080506371103070201080011060002000012030013000910190005070008061700190200050200012600000000091708100622000115001116051200170713000003070100201800090703290513020423051704010116060003011025000521031306000013040712173901150100290900161500110205160708230009071429010523020301081700320511031501060400110202002000000206110000083107060412032505021800230000130227171504080313070900000600043213171205130018040027161501240811000902140801210302200815001316012805000301191201060000120504082312020002001901081603' c5) x
on conflict (level) do update set bl = excluded.bl, cor = excluded.cor;

-- ---------- missão da semana ----------
-- >>> NÚMEROS AQUI <<< meta da equipe inteira, igual para todas (umas 190 fases somando todo mundo)
create or replace function public.team_unit(k int, c int) returns int language sql immutable set search_path = '' as $$
  select case k when 0 then 150000 when 1 then 200 when 2 then 40 when 3 then 30 else (array[2500, 1800, 1600, 1200, 700, 1300])[c + 1] end
$$;
create or replace function public.team_mon() returns date language sql stable set search_path = '' as $$ select date_trunc('week', public.day_br()::timestamp)::date $$;
-- 0 blocos, 1 vencer fases, 2 muito difíceis, 3 desafio do dia, 4 cor da semana (a cor troca a cada volta: azul, verde, amarelo, laranja, roxo, rosa)
create or replace function public.team_kind(w date) returns int language sql immutable set search_path = '' as $$ select ((((w - date '2026-12-28') / 7) % 5) + 5) % 5 $$;
create or replace function public.team_color(w date) returns int language sql immutable set search_path = '' as $$ select ((((w - date '2026-12-28') / 35) % 6) + 6) % 6 $$;

create or replace function public.team_open(t bigint) returns void language sql security definer set search_path = '' as $$
  insert into public.team_weeks (team, week) values (t, public.team_mon()) on conflict do nothing
$$;

-- soma a ajuda de uma pessoa: k vitórias e n pontos da missão
create or replace function public.team_put(u uuid, k int, v int) returns void language plpgsql security definer set search_path = '' as $$
declare w date := public.team_mon(); m public.team_members; g int; h int; a int;
begin
  select * into m from public.team_members where player = u;
  if m.team is null then return; end if;
  perform public.team_open(m.team);
  g := public.team_unit(public.team_kind(w), public.team_color(w));
  insert into public.team_help as e (week, team, player, wins, n, ok) values (w, m.team, u, k, v, m.week < w or (select week from public.teams where id = m.team) = w)
    on conflict (week, team, player) do update set wins = e.wins + excluded.wins, n = e.n + excluded.n;
  select hit into a from public.team_weeks where team = m.team and week = w for update;
  update public.team_weeks set total = total + v, hit = greatest(hit, least(4, (total + v) * 4 / g)) where team = m.team and week = w returning hit into h;
  if h > a then insert into public.team_msgs (team, player, kind) values (m.team, null, 10 + h); end if;
end $$;
create or replace function public.team_wins(u uuid, lv int[]) returns void language plpgsql security definer set search_path = '' as $$
declare k int := public.team_kind(public.team_mon()); c int := public.team_color(public.team_mon()); v int;
begin
  if coalesce(cardinality(lv), 0) = 0 then return; end if;
  select coalesce(sum(case k when 0 then coalesce(i.bl, 850) when 1 then 1 when 2 then (l >= 10 and l % 5 = 0)::int when 4 then coalesce(i.cor[c + 1], 8) else 0 end), 0) into v
    from unnest(lv) l left join public.level_info i on i.level = l;
  perform public.team_put(u, cardinality(lv), v);
end $$;
create or replace function public.team_daily() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.won and (tg_op = 'INSERT' or not old.won) and new.day >= public.team_mon() and public.team_kind(public.team_mon()) = 3 then perform public.team_put(new.player, 0, 1); end if;
  return null;
end $$;
drop trigger if exists team_daily on public.daily;
create trigger team_daily after insert or update on public.daily for each row execute function public.team_daily();

-- ---------- baús ----------
-- quantos baús de cada tipo a pessoa pode pegar (últimas 5 semanas). Pede 3 fases vencidas na semana; cada baú sai 1 vez por semana por pessoa, mesmo trocando de equipe
create or replace function public.team_ready(u uuid) returns int[] language sql stable security definer set search_path = '' as $$
  with x as (select h.week, max(w.hit) hit, coalesce(max(g.got), 0) got from public.team_help h join public.team_weeks w on w.team = h.team and w.week = h.week
      left join public.team_got g on g.week = h.week and g.player = u where h.player = u and h.ok and h.wins >= 3 and h.week >= public.team_mon() - 28 group by h.week)
  select array(select (select count(*)::int from x where i > x.got and i <= x.hit) from generate_series(1, 4) i)
$$;
create or replace function public.team_claim() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); o int[];
begin
  perform 1 from public.players where id = u for update;
  o := public.team_ready(u);
  insert into public.team_got as g (week, player, got) select h.week, u, max(w.hit) from public.team_help h join public.team_weeks w on w.team = h.team and w.week = h.week
    where h.player = u and h.ok and h.wins >= 3 and h.week >= public.team_mon() - 28 and w.hit > 0 group by h.week
    on conflict (week, player) do update set got = greatest(g.got, excluded.got);
  return to_jsonb(o);
end $$;

-- ---------- histórico da pessoa nas equipes ----------
-- eq1 = semanas em 1º; eqs = maior sequência em 1º; eqc = fez metade ou mais da missão sozinho (tudo em semanas encerradas, com 3 ou mais pessoas ajudando, para não valer em equipe de mentira)
-- eqf = missões completas (com 3 fases ou mais na semana); eqp = maior parte da missão feita, em %; eqw = semanas ajudando; eqb = baús abertos
create or replace function public.team_stats_of(u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with h as (select e.week, e.team, e.n, e.wins, w.hit from public.team_help e join public.team_weeks w on w.team = e.team and w.week = e.week where e.player = u),
  c as (select h.week, h.n, x.tot, h.n = x.top as um from h cross join lateral (select max(n) top, sum(n) tot, count(*) filter (where n > 0) k from public.team_help o where o.team = h.team and o.week = h.week) x
    where h.week < public.team_mon() and h.n > 0 and x.k >= 3),
  s as (select count(*) k from (select week - (row_number() over (order by week))::int * 7 g from (select distinct week from c where um) d) i group by g)
  select jsonb_build_object('eq1', (select count(distinct week) from c where um), 'eqs', coalesce((select max(k) from s), 0), 'eqc', (select count(distinct week) from c where um and n * 2 >= tot),
    'eqp', coalesce((select max(n * 100 / tot) from c), 0), 'eqf', (select count(distinct week) from h where hit >= 4 and wins >= 3), 'eqw', (select count(distinct week) from h where n > 0), 'eqb', coalesce((select sum(got) from public.team_got where player = u), 0))
$$;
create or replace function public.team_stats(p_tag text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := case when p_tag is null then u else (select id from public.players where tag = p_tag) end;
begin
  if f is null then return null; end if;
  return public.team_stats_of(f) || jsonb_build_object('eqn', (select x.name from public.team_members m join public.teams x on x.id = m.team where m.player = f));
end $$;

-- ---------- a equipe ----------
create or replace function public.team_view(u uuid, t bigint) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('n', x.name, 'c', x.crest, 'code', x.code, 'own', x.owner = u, 'total', w.total, 'hit', w.hit, 'target', public.team_unit(public.team_kind(w.week), public.team_color(w.week)),
    'ok', coalesce(h.ok, m.week < w.week or x.week = w.week), 'wins', coalesce(h.wins, 0), 'got', coalesce((select got from public.team_got where week = w.week and player = u), 0),
    -- quem mais ajudou na semana passada (com pelo menos 2 pessoas ajudando)
    'last', (select jsonb_build_object('t', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'me', q.id = u, 'v', z.n, 'p', z.n * 100 / z.tot, 'hit', z.hit) from (
        select e.player, e.n, sum(e.n) over () tot, count(*) over () k, l.hit from public.team_help e join public.team_weeks l on l.team = e.team and l.week = e.week where e.team = t and e.week = w.week - 7 and e.n > 0 order by e.n desc, e.player limit 1) z
      join public.players q on q.id = z.player where z.k >= 2),
    'rows', (select jsonb_agg(jsonb_build_object('t', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'l', q.level, 'v', coalesce(e.n, 0), 'me', q.id = u, 'own', q.id = x.owner,
        'd', public.day_br() - (q.seen_at at time zone 'America/Sao_Paulo')::date) order by coalesce(e.n, 0) desc, y.at, q.id)
      from public.team_members y join public.players q on q.id = y.player left join public.team_help e on e.week = w.week and e.team = t and e.player = y.player where y.team = t),
    'msgs', coalesce((select jsonb_agg(z.j order by z.id desc) from (select g.id, jsonb_build_object('id', g.id, 't', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'k', g.kind, 's', extract(epoch from now() - g.at)::int, 'me', q.id = u,
        'give', g.kind = 4 and q.id <> u and g.at > now() - interval '24 hours' and q.asked_at is not null and not exists (select 1 from public.gifts f where f.a = u and f.b = q.id and f.day = public.day_br())) j
      from public.team_msgs g left join public.players q on q.id = g.player where g.team = t order by g.id desc limit 20) z), '[]'::jsonb))
  from public.teams x join public.team_weeks w on w.team = x.id and w.week = public.team_mon() join public.team_members m on m.team = x.id and m.player = u
    left join public.team_help h on h.week = w.week and h.team = x.id and h.player = u where x.id = t
$$;
-- equipes com vaga: primeiro as que estão quase cheias
create or replace function public.team_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', z.name, 'c', z.crest, 'code', z.code, 'p', z.p) order by z.p desc, z.seen desc), '[]'::jsonb) from (
    select x.name, x.crest, x.code, count(*) p, max(q.seen_at) seen from public.teams x join public.team_members m on m.team = x.id join public.players q on q.id = m.player
    where x.alive and not exists (select 1 from public.team_bans b where b.team = x.id and b.player = auth.uid())
    group by x.id having count(*) < 10 and max(q.seen_at) > now() - interval '14 days' order by p desc, seen desc limit 20) z
$$;
create or replace function public.team_home() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); t bigint := (select team from public.team_members where player = u); w date := public.team_mon();
begin
  if t is not null then
    perform public.team_open(t);
    update public.teams set owner = (select player from public.team_members where team = t order by at, player limit 1) where id = t and not exists (select 1 from public.team_members where team = t and player = owner);
  end if;
  return jsonb_build_object('kind', public.team_kind(w), 'cor', public.team_color(w), 'unit', public.team_unit(public.team_kind(w), public.team_color(w)),
    'left', extract(epoch from ((w + 7)::timestamp at time zone 'America/Sao_Paulo') - now())::int, 'ready', to_jsonb(public.team_ready(u)), 'st', public.team_stats_of(u),
    'team', case when t is not null then public.team_view(u, t) end, 'list', case when t is null then public.team_list() end);
end $$;

create or replace function public.team_enter(u uuid, t bigint) returns text language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.teams where id = t for update;
  if (select count(*) from public.team_members where team = t) >= 10 then return 'cheia'; end if;
  insert into public.team_members (player, team, week) values (u, t, public.team_mon());
  insert into public.team_msgs (team, player, kind) values (t, u, 5);
  return 'ok';
end $$;
create or replace function public.team_join(p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.players; t bigint := (select id from public.teams where code = upper(btrim(coalesce(p_code, ''))) and alive);
begin
  select * into r from public.players where id = u for update;
  if r.level < 15 then return 'fase'; end if;
  if exists (select 1 from public.team_members where player = u) then return 'ja'; end if;
  if t is null then return 'nao'; end if;
  if exists (select 1 from public.team_bans where team = t and player = u) then return 'fora'; end if;
  return public.team_enter(u, t);
end $$;
create or replace function public.team_make(p_name text, p_crest int) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.players; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; t bigint;
  nm text := left(btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[^[:alnum:] ._-]', '', 'g'), '\s+', ' ', 'g')), 18);
begin
  select * into r from public.players where id = u for update;
  if r.level < 15 then return 'fase'; end if;
  if exists (select 1 from public.team_members where player = u) then return 'ja'; end if;
  if length(nm) < 3 then return 'curto'; end if;
  if nm !~ '[[:alpha:]]' or not public.name_ok(p_name) or not public.name_ok(nm) then return 'nome'; end if;
  if (select count(*) from public.teams where maker = u and created_at > now() - interval '24 hours') >= 3 then return 'limite'; end if;
  if exists (select 1 from public.teams where alive and lower(name) = lower(nm)) then return 'usado'; end if;
  for i in 1 .. 20 loop
    select string_agg(substr(abc, 1 + floor(random() * 31)::int, 1), '') into c from generate_series(1, 6);
    begin
      insert into public.teams (name, crest, code, owner, maker, week) values (nm, greatest(0, least(7, coalesce(p_crest, 0))), c, u, u, public.team_mon()) returning id into t;
      return public.team_enter(u, t);
    exception when unique_violation then
      if exists (select 1 from public.teams where alive and lower(name) = lower(nm)) then return 'usado'; end if;
    end;
  end loop;
  return 'limite';
end $$;
create or replace function public.team_out(u uuid) returns void language plpgsql security definer set search_path = '' as $$
declare t bigint := (select team from public.team_members where player = u);
begin
  if t is null then return; end if;
  perform 1 from public.teams where id = t for update;
  delete from public.team_members where player = u;
  delete from public.team_msgs where team = t and player = u;
  update public.teams set alive = exists (select 1 from public.team_members where team = t),
    owner = case when owner = u then (select player from public.team_members where team = t order by at, player limit 1) else owner end where id = t;
end $$;
create or replace function public.team_leave() returns void language plpgsql security definer set search_path = '' as $$ begin perform public.team_out(public.social_me()); end $$;
create or replace function public.team_kick(p_tag text) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag); t bigint;
begin
  select x.id into t from public.teams x join public.team_members m on m.team = x.id where x.owner = u and m.player = f and f <> u;
  if t is null then return false; end if;
  perform public.team_out(f); insert into public.team_bans (team, player) values (t, f) on conflict do nothing;
  return true;
end $$;
-- recados prontos: 0 a 3 = frases, 4 = pedir vida (5 = entrou, 11 a 14 = baú aberto, só o servidor escreve)
create or replace function public.team_say(p_kind int) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); t bigint;
begin
  perform 1 from public.players where id = u for update;
  select team into t from public.team_members where player = u;
  if t is null or p_kind is null or p_kind not between 0 and 4 or exists (select 1 from public.team_msgs where team = t and player = u and kind < 5 and at > now() - interval '8 seconds') then return false; end if;
  if p_kind = 4 then delete from public.team_msgs where team = t and player = u and kind = 4; update public.players set asked_at = now() where id = u; end if;
  insert into public.team_msgs (team, player, kind) values (t, u, p_kind);
  delete from public.team_msgs where team = t and id <= (select id from public.team_msgs where team = t order by id desc offset 40 limit 1);
  return true;
end $$;

-- ---------- funções antigas que mudam ----------
-- igual à da etapa8.sql, mas vale também para quem é da mesma equipe
create or replace function public.send_life(p_tag text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag); d date := public.day_br();
begin
  if f is null or f = u or not (exists (select 1 from public.friends where a = u and b = f) or exists (select 1 from public.team_members a join public.team_members b on b.team = a.team where a.player = u and b.player = f)) then return 'nao'; end if;
  perform 1 from public.players where id in (u, f) order by id for update;
  if exists (select 1 from public.gifts where a = u and b = f and day = d) then return 'ja'; end if;
  if (select count(*) from public.gifts where a = u and day = d) >= 5 then return 'limite'; end if;
  if (select count(*) from public.gifts where b = f and day = d) >= 5 or (select count(*) from public.gifts where b = f and not taken) >= 5 then return 'cheio'; end if;
  insert into public.gifts (a, b, day) values (u, f, d);
  return 'ok';
end $$;
-- igual à da etapa8.sql, mais a missão da equipe
create or replace function public.add_points(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.players; e record; credit numeric; need numeric; dw int; last int; ad int := 0; k int := 0; q boolean; m text := public.month_br(); tot int; lv int[] := array[]::int[];
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 300 then raise exception 'pedido invalido'; end if;
  perform public.close_months();
  select * into r from public.players where id = u for update;
  credit := least(86400, extract(epoch from now() - coalesce(r.scored_at, now() - interval '1 hour')));
  dw := case when r.day_on = public.day_br() then r.day_wins else 0 end; last := r.scored_level;
  q := exists (select 1 from public.passes where month = m and player = u);
  for e in select (x->>0)::int as n, greatest(0, least(8, (x->>1)::int)) as s from jsonb_array_elements(p) x
      where jsonb_typeof(x) = 'array' and x->>0 ~ '^\d{1,6}$' and x->>1 ~ '^\d{1,2}$' order by 1 loop
    continue when e.n <= last;
    exit when e.n >= r.level or dw >= 150;
    need := coalesce((select ms from public.level_min where level = e.n), 30000) / 3000.0;
    exit when need > credit;
    credit := credit - need; dw := dw + 1; k := k + 1; last := e.n; lv := lv || e.n;
    ad := ad + round(public.level_pts(e.n) * (1 + e.s * 0.25) * case when q then 2 else 1 end);
  end loop;
  if ad > 0 then
    update public.players set scored_level = last, scored_at = now() - credit * interval '1 second', day_wins = dw, day_on = public.day_br() where id = u;
    insert into public.scores as s (month, player, pts, queen) values (m, u, ad, q)
      on conflict (month, player) do update set pts = s.pts + excluded.pts, queen = s.queen or excluded.queen, at = now();
    perform public.after_wins(u, k);     -- corrida e meta da colônia (etapa9.sql)
    perform public.team_wins(u, lv);     -- missão da equipe
  end if;
  select pts into tot from public.scores where month = m and player = u;
  return jsonb_build_object('done', last, 'add', ad, 'pts', coalesce(tot, 0));
end $$;
-- igual à da etapa9.sql, mais a equipe
create or replace function public.claim_extra(g uuid, u uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.race_members m set player = u where player = g and not exists (select 1 from public.race_members o where o.player = u and (o.day = m.day or o.race = m.race));
  insert into public.daily as d (day, player, pct, won, ms, at) select day, u, pct, won, ms, at from public.daily where player = g
    on conflict (day, player) do update set pct = greatest(d.pct, excluded.pct), won = d.won or excluded.won, ms = least(d.ms, excluded.ms);
  insert into public.colony_wins as c (week, player, wins, got) select week, u, wins, got from public.colony_wins where player = g
    on conflict (week, player) do update set wins = greatest(c.wins, excluded.wins), got = greatest(c.got, excluded.got);
  -- equipe: o visitante leva a ajuda e os baús; a equipe dele só vai junto se a conta não tiver uma
  insert into public.team_help as e (week, team, player, wins, n, ok) select week, team, u, wins, n, ok from public.team_help where player = g
    on conflict (week, team, player) do update set wins = e.wins + excluded.wins, n = e.n + excluded.n, ok = e.ok or excluded.ok;
  insert into public.team_got as e (week, player, got) select week, u, got from public.team_got where player = g on conflict (week, player) do update set got = greatest(e.got, excluded.got);
  if exists (select 1 from public.team_members where player = u) then perform public.team_out(g);
  else
    update public.teams set owner = u where owner = g; update public.team_msgs set player = u where player = g;
    update public.team_members set player = u where player = g;
  end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['name_ok(text)','team_unit(int,int)','team_mon()','team_kind(date)','team_color(date)','team_open(bigint)','team_put(uuid,int,int)','team_wins(uuid,int[])','team_daily()','team_ready(uuid)','team_stats_of(uuid)','team_stats(text)','team_claim()','team_view(uuid,bigint)',
    'team_list()','team_home()','team_enter(uuid,bigint)','team_join(text)','team_make(text,int)','team_out(uuid)','team_leave()','team_kick(text)','team_say(int)','send_life(text)','add_points(jsonb)','claim_extra(uuid,uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['team_claim()','team_stats(text)','team_home()','team_join(text)','team_make(text,int)','team_leave()','team_kick(text)','team_say(int)','send_life(text)','add_points(jsonb)'] loop
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
