ALTER TABLE "clubs" ADD COLUMN IF NOT EXISTS "is_example" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
INSERT INTO users (id, email, password_hash) VALUES ('9fea57f5-157a-5a41-ad71-973c56387301', 'examples@gsn.invalid', '!no-login') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO clubs (id, owner_id, name, slug, country, city, about, accent, template, tagline, currency, is_example) VALUES ('97cda7de-3564-5a41-b850-42ab2aa80ae3','9fea57f5-157a-5a41-ad71-973c56387301','Kafue River FC','kafue-river-fc','ZM','Lusaka','Kafue River FC is an example football club, made by GSN to show what a club looks like on the network: its website, squad, results, shop, tickets and memberships. It is not a real club.','#1b8a3a','stadium','Pride of the river since 1998.','USD',true) ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'fcd1df6d-5e45-57a2-a414-e0210904fec1','97cda7de-3564-5a41-b850-42ab2aa80ae3','Mwila Banda','Goalkeeper',1,'1994-01-10',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '9ce8ef72-54d9-51d1-abfe-c10504d82e22','97cda7de-3564-5a41-b850-42ab2aa80ae3','Chanda Phiri','Defender',2,'1995-02-11',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'cda8f521-b5fd-5650-9629-dfef4becd457','97cda7de-3564-5a41-b850-42ab2aa80ae3','Joseph Tembo','Defender',3,'1996-03-12',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '034e363a-4d03-5986-9d76-e662adacf4ce','97cda7de-3564-5a41-b850-42ab2aa80ae3','Brian Mulenga','Midfielder',4,'1997-04-13',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '7bc9fe52-bc7f-5b60-8a45-61e4ef587355','97cda7de-3564-5a41-b850-42ab2aa80ae3','Kelvin Zulu','Midfielder',5,'1998-05-14',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '37c290db-850a-5712-9bd8-28cee5dad649','97cda7de-3564-5a41-b850-42ab2aa80ae3','Moses Lungu','Midfielder',6,'1999-06-15',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '582fac8d-1c67-5b79-a2c4-7788449b4612','97cda7de-3564-5a41-b850-42ab2aa80ae3','Patrick Sakala','Forward',7,'2000-07-16',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'c155ed37-c4d7-5b18-877e-82cc3fc20b7e','97cda7de-3564-5a41-b850-42ab2aa80ae3','Emmanuel Chileshe','Forward',17,'2001-08-17',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '6c75708f-e5cd-5358-b4cb-bd411eddadc3','97cda7de-3564-5a41-b850-42ab2aa80ae3','Lusaka United',(current_date - 7),'Lusaka','Football League',3,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'af541f0e-bd03-51c2-a0e2-f1ebe1b5b4ae','97cda7de-3564-5a41-b850-42ab2aa80ae3','Lusaka Rovers',(current_date - 14),'Away','Football League',1,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'f35cecdc-7524-511c-873d-4abf8c5dadd7','97cda7de-3564-5a41-b850-42ab2aa80ae3','Lusaka City',(current_date - 21),'Lusaka','Football League',2,0 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '52806bb4-3de5-5b8a-a056-46f006cb6152','97cda7de-3564-5a41-b850-42ab2aa80ae3','Lusaka Wanderers',(current_date - 28),'Away','Football League',0,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'a4a8934f-1afd-52b4-adaa-5c0cdd46ef19','97cda7de-3564-5a41-b850-42ab2aa80ae3','Kafue River FC open their new season','News','The squad is back in training and the first fixture is set. Members of the Stand get first pick of match tickets, and the new home shirt is in the shop now.',now() - interval '3 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'bd015c38-7fbc-5992-a1de-9c5d9d48f028','97cda7de-3564-5a41-b850-42ab2aa80ae3','Meet the squad','News','Eight players, one goal: a title for Lusaka. Find every player''s profile and position on the Squad page.',now() - interval '8 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '72603f87-02d2-5169-b7a3-df021f5a3fa9','97cda7de-3564-5a41-b850-42ab2aa80ae3','Kafue River FC home replica shirt','Official home replica shirt of Kafue River FC. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT 'b78f00f3-43f2-53ef-b580-8e57c4f1fffa','97cda7de-3564-5a41-b850-42ab2aa80ae3','Kafue River FC away replica shirt','Official away replica shirt of Kafue River FC. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '30d8ea12-7a21-5a1c-9b46-2612b0647cd6','97cda7de-3564-5a41-b850-42ab2aa80ae3','Supporters'' scarf','Official supporters'' scarf of Kafue River FC. Example product.',1500,NULL WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO ticket_events (id, club_id, title, opponent, starts_at, venue, price_cents, capacity) SELECT '0c27e1ae-bb7b-5904-b8a3-a60eb94151b2','97cda7de-3564-5a41-b850-42ab2aa80ae3','Football League: home game','Lusaka City',(now() + interval '12 days'),'Lusaka Arena',500,800 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO club_stand_settings (club_id, open, founder_limit, perks) SELECT '97cda7de-3564-5a41-b850-42ab2aa80ae3', true, 100, 'Member number, first pick of tickets and a vote on what fans decide.' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='97cda7de-3564-5a41-b850-42ab2aa80ae3') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO clubs (id, owner_id, name, slug, country, city, about, accent, template, tagline, currency, is_example) VALUES ('8aea3872-e5d7-5952-bf74-8a7ad589a604','9fea57f5-157a-5a41-ad71-973c56387301','Copperbelt Comets','copperbelt-comets','ZM','Kitwe','Copperbelt Comets is an example netball club, made by GSN to show what a club looks like on the network: its website, squad, results, shop, tickets and memberships. It is not a real club.','#d6336c','broadcast','Fast hands, bright futures.','USD',true) ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'd6e7203c-4a24-5127-9074-84a969ca3125','8aea3872-e5d7-5952-bf74-8a7ad589a604','Natasha Mwale','Goal Shooter',1,'1994-01-10',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '12434158-dadc-5ab5-8c5b-5128ffb42e9d','8aea3872-e5d7-5952-bf74-8a7ad589a604','Ruth Chilufya','Goal Attack',2,'1995-02-11',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'e24ec495-4ba2-518f-bc62-3db3a3f52ab2','8aea3872-e5d7-5952-bf74-8a7ad589a604','Grace Ngoma','Wing Attack',3,'1996-03-12',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '688e7fc6-843f-527c-9656-8cb6c1b17a19','8aea3872-e5d7-5952-bf74-8a7ad589a604','Esther Kabwe','Centre',4,'1997-04-13',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '125c9ecb-1158-5bc6-8ece-f6ac6c508474','8aea3872-e5d7-5952-bf74-8a7ad589a604','Mary Musonda','Wing Defence',5,'1998-05-14',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'cad5ac1e-99fa-591f-8250-9196d239bf08','8aea3872-e5d7-5952-bf74-8a7ad589a604','Agness Bwalya','Goal Defence',6,'1999-06-15',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '0971fd46-0cae-5f15-ae23-719fe50b258f','8aea3872-e5d7-5952-bf74-8a7ad589a604','Precious Lungu','Goal Keeper',7,'2000-07-16',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '3a35435f-a827-51e7-aa4e-6ad986440534','8aea3872-e5d7-5952-bf74-8a7ad589a604','Faith Mumba','Centre',17,'2001-08-17',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '6fb0e4ed-d616-5ec6-9114-2d63066f1804','8aea3872-e5d7-5952-bf74-8a7ad589a604','Kitwe United',(current_date - 7),'Kitwe','Netball League',3,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'a405154c-5d86-57be-bf91-29589ec4c479','8aea3872-e5d7-5952-bf74-8a7ad589a604','Kitwe Rovers',(current_date - 14),'Away','Netball League',1,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '1c96dd69-a37a-5c7e-9556-151b766d9b83','8aea3872-e5d7-5952-bf74-8a7ad589a604','Kitwe City',(current_date - 21),'Kitwe','Netball League',2,0 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'dc84cf19-a6ee-587b-b036-f68c0b0f5c02','8aea3872-e5d7-5952-bf74-8a7ad589a604','Kitwe Wanderers',(current_date - 28),'Away','Netball League',0,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'd00a79f8-eeab-54fe-8e14-994ecba7a6c2','8aea3872-e5d7-5952-bf74-8a7ad589a604','Copperbelt Comets open their new season','News','The squad is back in training and the first fixture is set. Members of the Stand get first pick of match tickets, and the new home shirt is in the shop now.',now() - interval '3 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'ac7671de-6144-5589-9b22-a5fb36d9ee36','8aea3872-e5d7-5952-bf74-8a7ad589a604','Meet the squad','News','Eight players, one goal: a title for Kitwe. Find every player''s profile and position on the Squad page.',now() - interval '8 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT 'a0139c21-9da4-513e-b001-1eb444a83dd2','8aea3872-e5d7-5952-bf74-8a7ad589a604','Copperbelt Comets home replica shirt','Official home replica shirt of Copperbelt Comets. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT 'cd0927d2-5b55-565b-b88d-d80d05e53204','8aea3872-e5d7-5952-bf74-8a7ad589a604','Copperbelt Comets away replica shirt','Official away replica shirt of Copperbelt Comets. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '06e573a8-23ed-52a6-93dc-0b791ac53c87','8aea3872-e5d7-5952-bf74-8a7ad589a604','Supporters'' scarf','Official supporters'' scarf of Copperbelt Comets. Example product.',1500,NULL WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO ticket_events (id, club_id, title, opponent, starts_at, venue, price_cents, capacity) SELECT '5ec4b782-c56c-5542-bec4-af5a4ac08b36','8aea3872-e5d7-5952-bf74-8a7ad589a604','Netball League: home game','Kitwe City',(now() + interval '12 days'),'Kitwe Arena',500,800 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO club_stand_settings (club_id, open, founder_limit, perks) SELECT '8aea3872-e5d7-5952-bf74-8a7ad589a604', true, 100, 'Member number, first pick of tickets and a vote on what fans decide.' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='8aea3872-e5d7-5952-bf74-8a7ad589a604') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO clubs (id, owner_id, name, slug, country, city, about, accent, template, tagline, currency, is_example) VALUES ('1447ccb7-82ec-547f-b714-bf2bf032c81c','9fea57f5-157a-5a41-ad71-973c56387301','Harbour City Hoops','harbour-city-hoops','ZA','Durban','Harbour City Hoops is an example basketball club, made by GSN to show what a club looks like on the network: its website, squad, results, shop, tickets and memberships. It is not a real club.','#f08c00','clean','Built on the coast, played above the rim.','USD',true) ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '93e989a5-5619-5148-80ef-74ace3e31eec','1447ccb7-82ec-547f-b714-bf2bf032c81c','Sipho Ndlovu','Point Guard',1,'1994-01-10',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'eae29da7-9b06-58dd-b9e4-415fde8d80d8','1447ccb7-82ec-547f-b714-bf2bf032c81c','Thabo Mokoena','Shooting Guard',2,'1995-02-11',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'c8f8e68b-c1b1-58e9-b740-05d527f57681','1447ccb7-82ec-547f-b714-bf2bf032c81c','Lwazi Dlamini','Small Forward',3,'1996-03-12',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '10f58a19-e4d9-5831-9bb7-ca96dc2006e9','1447ccb7-82ec-547f-b714-bf2bf032c81c','Ayanda Khumalo','Power Forward',4,'1997-04-13',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '8592f700-9ef2-5cf6-bd0d-2148f87c403a','1447ccb7-82ec-547f-b714-bf2bf032c81c','Bongani Zulu','Centre',5,'1998-05-14',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'fb2d3f6d-3962-54b3-8dc4-8574084f3734','1447ccb7-82ec-547f-b714-bf2bf032c81c','Kyle Naidoo','Point Guard',6,'1999-06-15',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'da792546-c60b-5d5d-bf84-b3de3a7c5704','1447ccb7-82ec-547f-b714-bf2bf032c81c','Lindani Mthembu','Small Forward',7,'2000-07-16',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'ebc5ef7d-502d-5ca3-b91a-05432f9fef06','1447ccb7-82ec-547f-b714-bf2bf032c81c','Ethan Pillay','Centre',17,'2001-08-17',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '247bc928-14a7-5b62-9355-cb9b39c56992','1447ccb7-82ec-547f-b714-bf2bf032c81c','Durban United',(current_date - 7),'Durban','Basketball League',78,64 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '2c0212d7-e73e-5c94-ad1b-08e3eaa1ba6e','1447ccb7-82ec-547f-b714-bf2bf032c81c','Durban Rovers',(current_date - 14),'Away','Basketball League',81,85 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '82879886-7451-527f-abc0-f03eef010940','1447ccb7-82ec-547f-b714-bf2bf032c81c','Durban City',(current_date - 21),'Durban','Basketball League',92,77 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '47250eea-35f1-5c8e-9d8e-f43c311b06ac','1447ccb7-82ec-547f-b714-bf2bf032c81c','Durban Wanderers',(current_date - 28),'Away','Basketball League',70,68 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'af315dac-d547-5380-9f32-86d90f25565c','1447ccb7-82ec-547f-b714-bf2bf032c81c','Harbour City Hoops open their new season','News','The squad is back in training and the first fixture is set. Members of the Stand get first pick of match tickets, and the new home shirt is in the shop now.',now() - interval '3 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT '97598875-d47f-595f-a203-985ac9488964','1447ccb7-82ec-547f-b714-bf2bf032c81c','Meet the squad','News','Eight players, one goal: a title for Durban. Find every player''s profile and position on the Squad page.',now() - interval '8 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '9d3b60d5-6357-5040-bf9f-ab2f1ba9d90c','1447ccb7-82ec-547f-b714-bf2bf032c81c','Harbour City Hoops home replica shirt','Official home replica shirt of Harbour City Hoops. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '8af25f5a-c210-5e61-bd9d-9eeb3b6d45dd','1447ccb7-82ec-547f-b714-bf2bf032c81c','Harbour City Hoops away replica shirt','Official away replica shirt of Harbour City Hoops. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT 'e328d9c0-ef6c-57a1-ad7e-e8a57ffd1656','1447ccb7-82ec-547f-b714-bf2bf032c81c','Supporters'' scarf','Official supporters'' scarf of Harbour City Hoops. Example product.',1500,NULL WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO ticket_events (id, club_id, title, opponent, starts_at, venue, price_cents, capacity) SELECT '528b82a7-d488-549e-a4f5-6676de856833','1447ccb7-82ec-547f-b714-bf2bf032c81c','Basketball League: home game','Durban City',(now() + interval '12 days'),'Durban Arena',500,800 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO club_stand_settings (club_id, open, founder_limit, perks) SELECT '1447ccb7-82ec-547f-b714-bf2bf032c81c', true, 100, 'Member number, first pick of tickets and a vote on what fans decide.' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='1447ccb7-82ec-547f-b714-bf2bf032c81c') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO clubs (id, owner_id, name, slug, country, city, about, accent, template, tagline, currency, is_example) VALUES ('d2d83092-45c2-52c3-8202-66c23787d257','9fea57f5-157a-5a41-ad71-973c56387301','Highveld Rhinos RFC','highveld-rhinos','ZA','Pretoria','Highveld Rhinos RFC is an example rugby club, made by GSN to show what a club looks like on the network: its website, squad, results, shop, tickets and memberships. It is not a real club.','#1c3d8f','stadium','Front row to full back, we charge together.','USD',true) ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '88fe71d2-eb18-5723-bbe0-4175a875ceb5','d2d83092-45c2-52c3-8202-66c23787d257','Pieter van Wyk','Prop',1,'1994-01-10',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '5aa2c0db-7419-5d82-ac13-3520a26c9654','d2d83092-45c2-52c3-8202-66c23787d257','Johan Botha','Hooker',2,'1995-02-11',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'f94de2b9-ab7b-5c10-ad60-300666195802','d2d83092-45c2-52c3-8202-66c23787d257','Sizwe Mahlangu','Lock',3,'1996-03-12',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '5f19e530-e4c1-5a54-851c-c8acad7d7890','d2d83092-45c2-52c3-8202-66c23787d257','Ruan Steyn','Flanker',4,'1997-04-13',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '2bdd8d33-da4e-54c4-8048-5346a30ef265','d2d83092-45c2-52c3-8202-66c23787d257','Tshepo Molefe','Number Eight',5,'1998-05-14',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '0850624e-9664-5f58-8af5-3f2abf3845fe','d2d83092-45c2-52c3-8202-66c23787d257','Dean Jacobs','Scrum-half',6,'1999-06-15',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '8d15704c-6cae-5c95-b2f1-f4ba56535a42','d2d83092-45c2-52c3-8202-66c23787d257','Liam Fourie','Fly-half',7,'2000-07-16',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '327a8975-24d0-58c4-a055-0008b7138889','d2d83092-45c2-52c3-8202-66c23787d257','Kagiso Sithole','Centre',17,'2001-08-17',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'eecb9fcc-2917-560d-be91-0d414e83cdf8','d2d83092-45c2-52c3-8202-66c23787d257','Pretoria United',(current_date - 7),'Pretoria','Rugby League',27,13 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '6870eaf0-976d-56dc-8f6c-b3e5f7c9af71','d2d83092-45c2-52c3-8202-66c23787d257','Pretoria Rovers',(current_date - 14),'Away','Rugby League',18,22 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'e7b78a6a-11cf-5266-86e3-49fffc42061b','d2d83092-45c2-52c3-8202-66c23787d257','Pretoria City',(current_date - 21),'Pretoria','Rugby League',34,10 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '7b2bdc5d-132f-5de4-9ff3-846df11c63f2','d2d83092-45c2-52c3-8202-66c23787d257','Pretoria Wanderers',(current_date - 28),'Away','Rugby League',21,21 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'e45531c1-bcc7-5224-969d-fc62c9374781','d2d83092-45c2-52c3-8202-66c23787d257','Highveld Rhinos RFC open their new season','News','The squad is back in training and the first fixture is set. Members of the Stand get first pick of match tickets, and the new home shirt is in the shop now.',now() - interval '3 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'ad106c58-6d7f-53b1-9997-7b83133e1fba','d2d83092-45c2-52c3-8202-66c23787d257','Meet the squad','News','Eight players, one goal: a title for Pretoria. Find every player''s profile and position on the Squad page.',now() - interval '8 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT 'b7925c68-51a5-5cd2-b354-545f99a151b4','d2d83092-45c2-52c3-8202-66c23787d257','Highveld Rhinos RFC home replica shirt','Official home replica shirt of Highveld Rhinos RFC. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '1676754a-cbb5-5748-9c77-776a297eefac','d2d83092-45c2-52c3-8202-66c23787d257','Highveld Rhinos RFC away replica shirt','Official away replica shirt of Highveld Rhinos RFC. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '6212ef54-bf21-5132-98d3-73a70c7ecf03','d2d83092-45c2-52c3-8202-66c23787d257','Supporters'' scarf','Official supporters'' scarf of Highveld Rhinos RFC. Example product.',1500,NULL WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO ticket_events (id, club_id, title, opponent, starts_at, venue, price_cents, capacity) SELECT 'fa4aae19-3da7-5b6e-8320-7c7e1fdbf137','d2d83092-45c2-52c3-8202-66c23787d257','Rugby League: home game','Pretoria City',(now() + interval '12 days'),'Pretoria Arena',500,800 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO club_stand_settings (club_id, open, founder_limit, perks) SELECT 'd2d83092-45c2-52c3-8202-66c23787d257', true, 100, 'Member number, first pick of tickets and a vote on what fans decide.' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='d2d83092-45c2-52c3-8202-66c23787d257') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO clubs (id, owner_id, name, slug, country, city, about, accent, template, tagline, currency, is_example) VALUES ('fdd1abe5-2d77-5b44-8792-b2ada90ebd98','9fea57f5-157a-5a41-ad71-973c56387301','Lakeside Spikers VC','lakeside-spikers','KE','Kisumu','Lakeside Spikers VC is an example volleyball club, made by GSN to show what a club looks like on the network: its website, squad, results, shop, tickets and memberships. It is not a real club.','#0ca678','pitch','Serving the lake city with pride.','USD',true) ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '45f874b2-79c5-589b-a304-8f3bcdd6f2dd','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Brian Otieno','Setter',1,'1994-01-10',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '7c5f15b1-7477-5d70-b971-d31c98e2be93','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Kevin Ochieng','Outside Hitter',2,'1995-02-11',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '25899386-4c71-590c-8071-ac047fb5595b','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Mercy Akinyi','Outside Hitter',3,'1996-03-12',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '7d930db4-a3fb-555f-aa7f-4b25fdacc3f0','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Janet Atieno','Middle Blocker',4,'1997-04-13',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'ef4a6e38-4708-59ae-8dc3-98c8b97e6878','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Collins Owino','Middle Blocker',5,'1998-05-14',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'ab018e54-12b8-5b81-97ec-113eb21f1445','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Dennis Odhiambo','Opposite',6,'1999-06-15',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '099480b0-1677-5fbf-ab7f-439c3369fc04','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Sharon Adhiambo','Libero',7,'2000-07-16',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '1c978917-48e1-58fa-a29a-fd095e07a7b1','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Victor Omondi','Setter',17,'2001-08-17',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'ed65d622-76a8-558f-9811-5b1460b12977','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Kisumu United',(current_date - 7),'Kisumu','Volleyball League',3,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '0f73d350-ca88-5dc5-9f30-51c0f9c59278','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Kisumu Rovers',(current_date - 14),'Away','Volleyball League',2,3 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '378728ab-991e-58eb-832c-e23c8684b90f','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Kisumu City',(current_date - 21),'Kisumu','Volleyball League',3,0 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '60c8f5be-2afb-5617-b161-98d81d30ec11','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Kisumu Wanderers',(current_date - 28),'Away','Volleyball League',3,2 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT '12302f4a-10c7-554f-a21a-e788e60f6c7e','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Lakeside Spikers VC open their new season','News','The squad is back in training and the first fixture is set. Members of the Stand get first pick of match tickets, and the new home shirt is in the shop now.',now() - interval '3 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT '85ec8ec5-f64f-5fd5-b285-a5f877d95abf','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Meet the squad','News','Eight players, one goal: a title for Kisumu. Find every player''s profile and position on the Squad page.',now() - interval '8 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '8fb6c45b-9ece-5e9b-a8ae-3416565781c5','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Lakeside Spikers VC home replica shirt','Official home replica shirt of Lakeside Spikers VC. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT 'bd748690-c450-5ed0-92b6-7b3f3f947a96','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Lakeside Spikers VC away replica shirt','Official away replica shirt of Lakeside Spikers VC. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '5ac17f53-2e81-5a6d-aa27-d2b7f1fc9fcd','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Supporters'' scarf','Official supporters'' scarf of Lakeside Spikers VC. Example product.',1500,NULL WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO ticket_events (id, club_id, title, opponent, starts_at, venue, price_cents, capacity) SELECT '30d2ea43-14db-50ba-a76d-abb6f4280353','fdd1abe5-2d77-5b44-8792-b2ada90ebd98','Volleyball League: home game','Kisumu City',(now() + interval '12 days'),'Kisumu Arena',500,800 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO club_stand_settings (club_id, open, founder_limit, perks) SELECT 'fdd1abe5-2d77-5b44-8792-b2ada90ebd98', true, 100, 'Member number, first pick of tickets and a vote on what fans decide.' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='fdd1abe5-2d77-5b44-8792-b2ada90ebd98') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO clubs (id, owner_id, name, slug, country, city, about, accent, template, tagline, currency, is_example) VALUES ('75f89869-ce83-5987-8ed7-216f421d9e2e','9fea57f5-157a-5a41-ad71-973c56387301','Accra Stars Futsal','accra-stars-futsal','GH','Accra','Accra Stars Futsal is an example futsal club, made by GSN to show what a club looks like on the network: its website, squad, results, shop, tickets and memberships. It is not a real club.','#e03131','broadcast','Five a side. All heart.','USD',true) ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'ddb57cd8-c70f-5b30-a5dc-8bc261141225','75f89869-ce83-5987-8ed7-216f421d9e2e','Kwame Mensah','Goalkeeper',1,'1994-01-10',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'efad30f2-4b0d-5f97-9212-2aa2f8c98fd5','75f89869-ce83-5987-8ed7-216f421d9e2e','Kofi Asante','Defender',2,'1995-02-11',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'c4603f68-fa52-5a80-8b90-18184c4d7800','75f89869-ce83-5987-8ed7-216f421d9e2e','Yaw Boateng','Winger',3,'1996-03-12',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT '7c674043-121f-567c-b456-091a57341d3f','75f89869-ce83-5987-8ed7-216f421d9e2e','Kojo Owusu','Winger',4,'1997-04-13',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'f0313299-9822-5a28-a7d7-98234a6ef353','75f89869-ce83-5987-8ed7-216f421d9e2e','Ama Darko','Pivot',5,'1998-05-14',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'f1475ec9-77a8-5823-9f71-92096b59dfbc','75f89869-ce83-5987-8ed7-216f421d9e2e','Nana Agyeman','Defender',6,'1999-06-15',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'ea3544ec-dc6c-53ea-a83e-a6df92417341','75f89869-ce83-5987-8ed7-216f421d9e2e','Kwabena Osei','Winger',7,'2000-07-16',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO players (id, club_id, name, position, shirt_number, date_of_birth, guardian_consent) SELECT 'db5d80fe-dc5f-5d6d-853d-137defc30c8c','75f89869-ce83-5987-8ed7-216f421d9e2e','Akosua Addo','Pivot',17,'2001-08-17',true WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '26c50397-2581-5bd7-80e2-379e44aa2fde','75f89869-ce83-5987-8ed7-216f421d9e2e','Accra United',(current_date - 7),'Accra','Futsal League',3,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '7a2ac90e-8604-51a4-8ddd-bed80cb6177c','75f89869-ce83-5987-8ed7-216f421d9e2e','Accra Rovers',(current_date - 14),'Away','Futsal League',1,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT 'af00b280-aab1-544e-8a63-314618121511','75f89869-ce83-5987-8ed7-216f421d9e2e','Accra City',(current_date - 21),'Accra','Futsal League',2,0 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO matches (id, club_id, opponent_name, played_on, venue, competition, goals_for, goals_against) SELECT '3a78e098-cecb-5e09-abed-4ee0e5223ea5','75f89869-ce83-5987-8ed7-216f421d9e2e','Accra Wanderers',(current_date - 28),'Away','Futsal League',0,1 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'c44e7ea7-294f-56ca-8106-afa47d6bd622','75f89869-ce83-5987-8ed7-216f421d9e2e','Accra Stars Futsal open their new season','News','The squad is back in training and the first fixture is set. Members of the Stand get first pick of match tickets, and the new home shirt is in the shop now.',now() - interval '3 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO posts (id, club_id, title, category, body, created_at) SELECT 'e0bebdca-5252-5280-8c04-1598653e1c34','75f89869-ce83-5987-8ed7-216f421d9e2e','Meet the squad','News','Eight players, one goal: a title for Accra. Find every player''s profile and position on the Squad page.',now() - interval '8 days' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '7ec167a0-6d6f-51ac-9542-3851a11b61d8','75f89869-ce83-5987-8ed7-216f421d9e2e','Accra Stars Futsal home replica shirt','Official home replica shirt of Accra Stars Futsal. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '4e1debb2-7be5-52f3-ac5c-3bcd20050f6a','75f89869-ce83-5987-8ed7-216f421d9e2e','Accra Stars Futsal away replica shirt','Official away replica shirt of Accra Stars Futsal. Example product.',3500,'S,M,L,XL,XXL' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO products (id, club_id, name, description, price_cents, sizes) SELECT '550b9050-c934-52f5-8fd4-2bffc31d723f','75f89869-ce83-5987-8ed7-216f421d9e2e','Supporters'' scarf','Official supporters'' scarf of Accra Stars Futsal. Example product.',1500,NULL WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO ticket_events (id, club_id, title, opponent, starts_at, venue, price_cents, capacity) SELECT '8b41a75d-383f-5faf-a8c6-1462d8e63b9c','75f89869-ce83-5987-8ed7-216f421d9e2e','Futsal League: home game','Accra City',(now() + interval '12 days'),'Accra Arena',500,800 WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO club_stand_settings (club_id, open, founder_limit, perks) SELECT '75f89869-ce83-5987-8ed7-216f421d9e2e', true, 100, 'Member number, first pick of tickets and a vote on what fans decide.' WHERE EXISTS (SELECT 1 FROM clubs WHERE id='75f89869-ce83-5987-8ed7-216f421d9e2e') ON CONFLICT DO NOTHING;
