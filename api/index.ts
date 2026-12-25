import 'dotenv/config';
import express, { type Express } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
const SCHOOLMIS_2569_2_RECORDS = [{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010001","school_name":"ชุมชนบ้านปางหมู","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":4,"k0_rooms":1,"k1_students":0,"k1_rooms":0,"k2_students":7,"k2_rooms":1,"p1_students":10,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":19,"p4_rooms":1,"p5_students":14,"p5_rooms":1,"p6_students":14,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":48,"total_female":33,"total_students":81,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010002","school_name":"บ้านกุงไม้สักมิตรภาพที่ 98","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":10,"k2_rooms":1,"p1_students":7,"p1_rooms":1,"p2_students":8,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":11,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":37,"total_female":30,"total_students":67,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010003","school_name":"บ้านทุ่งกองมู","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":15,"k2_rooms":1,"p1_students":11,"p1_rooms":1,"p2_students":15,"p2_rooms":1,"p3_students":24,"p3_rooms":1,"p4_students":19,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":56,"total_female":49,"total_students":105,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010004","school_name":"บ้านสบสอย","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":2,"k0_rooms":1,"k1_students":6,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":20,"p1_rooms":1,"p2_students":23,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":0,"p4_rooms":0,"p5_students":4,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":39,"total_female":36,"total_students":75,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010005","school_name":"บ้านในสอย","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":38,"k1_rooms":2,"k2_students":41,"k2_rooms":2,"p1_students":47,"p1_rooms":2,"p2_students":46,"p2_rooms":2,"p3_students":23,"p3_rooms":1,"p4_students":39,"p4_rooms":2,"p5_students":37,"p5_rooms":2,"p6_students":22,"p6_rooms":1,"m1_students":28,"m1_rooms":1,"m2_students":25,"m2_rooms":1,"m3_students":13,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":194,"total_female":165,"total_students":359,"total_rooms":17},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010006","school_name":"บ้านไม้สะเป่","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":1,"k1_rooms":1,"k2_students":2,"k2_rooms":1,"p1_students":19,"p1_rooms":1,"p2_students":10,"p2_rooms":1,"p3_students":11,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":10,"p5_rooms":1,"p6_students":6,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":45,"total_female":21,"total_students":66,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010007","school_name":"บ้านสบป่อง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":5,"k0_rooms":1,"k1_students":4,"k1_rooms":1,"k2_students":11,"k2_rooms":1,"p1_students":11,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":13,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":38,"total_female":38,"total_students":76,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010008","school_name":"บ้านใหม่","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":9,"k0_rooms":1,"k1_students":7,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":15,"p1_rooms":1,"p2_students":11,"p2_rooms":1,"p3_students":10,"p3_rooms":1,"p4_students":10,"p4_rooms":1,"p5_students":15,"p5_rooms":1,"p6_students":9,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":50,"total_female":48,"total_students":98,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010009","school_name":"บ้านท่าโป่งแดง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":7,"k2_rooms":1,"p1_students":14,"p1_rooms":1,"p2_students":19,"p2_rooms":1,"p3_students":17,"p3_rooms":1,"p4_students":13,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":41,"total_female":49,"total_students":90,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010012","school_name":"บ้านห้วยเดื่อ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":14,"k1_rooms":1,"k2_students":13,"k2_rooms":1,"p1_students":19,"p1_rooms":1,"p2_students":14,"p2_rooms":1,"p3_students":19,"p3_rooms":1,"p4_students":13,"p4_rooms":1,"p5_students":13,"p5_rooms":1,"p6_students":2,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":55,"total_female":52,"total_students":107,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010013","school_name":"อนุบาลเมือง (ป่าปุ๊มิตรภาพที่ 29)","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":13,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":4,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":11,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":29,"total_female":25,"total_students":54,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010015","school_name":"บ้านน้ำเพียงดิน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":1,"k1_students":10,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":28,"p2_rooms":1,"p3_students":15,"p3_rooms":1,"p4_students":13,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":51,"total_female":50,"total_students":101,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010016","school_name":"บ้านห้วยเสือเฒ่า(เจ้ากอแก้วอุปถัมภ์)","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":8,"k1_rooms":1,"k2_students":10,"k2_rooms":1,"p1_students":28,"p1_rooms":2,"p2_students":16,"p2_rooms":1,"p3_students":13,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":14,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":49,"total_female":51,"total_students":100,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010018","school_name":"ชุมชนบ้านผาบ่อง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":8,"k1_rooms":1,"k2_students":13,"k2_rooms":1,"p1_students":18,"p1_rooms":1,"p2_students":11,"p2_rooms":1,"p3_students":18,"p3_rooms":1,"p4_students":14,"p4_rooms":1,"p5_students":13,"p5_rooms":1,"p6_students":14,"p6_rooms":1,"m1_students":17,"m1_rooms":1,"m2_students":23,"m2_rooms":1,"m3_students":16,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":70,"total_female":95,"total_students":165,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010019","school_name":"อนุบาลแม่ฮ่องสอน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":39,"k1_rooms":2,"k2_students":52,"k2_rooms":3,"p1_students":96,"p1_rooms":4,"p2_students":83,"p2_rooms":4,"p3_students":122,"p3_rooms":4,"p4_students":98,"p4_rooms":4,"p5_students":108,"p5_rooms":4,"p6_students":104,"p6_rooms":4,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":363,"total_female":339,"total_students":702,"total_rooms":29},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010020","school_name":"บ้านน้ำส่อม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":5,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":36,"total_female":19,"total_students":55,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010021","school_name":"บ้านห้วยช่างคำ สาขาบ้านห้วยช่างเหล็ก","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":7,"k0_rooms":1,"k1_students":3,"k1_rooms":1,"k2_students":0,"k2_rooms":0,"p1_students":6,"p1_rooms":1,"p2_students":4,"p2_rooms":1,"p3_students":1,"p3_rooms":1,"p4_students":0,"p4_rooms":0,"p5_students":2,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":15,"total_female":12,"total_students":27,"total_rooms":7},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010023","school_name":"ร่มเกล้าปางตองในโครงการตามพระราชดำริ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":5,"k2_rooms":1,"p1_students":38,"p1_rooms":2,"p2_students":55,"p2_rooms":2,"p3_students":50,"p3_rooms":2,"p4_students":51,"p4_rooms":2,"p5_students":32,"p5_rooms":1,"p6_students":22,"p6_rooms":1,"m1_students":17,"m1_rooms":1,"m2_students":5,"m2_rooms":1,"m3_students":5,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":138,"total_female":149,"total_students":287,"total_rooms":15},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010024","school_name":"บ้านห้วยมะเขือส้ม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":11,"k0_rooms":1,"k1_students":18,"k1_rooms":1,"k2_students":20,"k2_rooms":1,"p1_students":18,"p1_rooms":1,"p2_students":21,"p2_rooms":1,"p3_students":16,"p3_rooms":1,"p4_students":24,"p4_rooms":1,"p5_students":23,"p5_rooms":1,"p6_students":17,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":95,"total_female":73,"total_students":168,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010025","school_name":"บ้านห้วยขาน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":11,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":18,"p1_rooms":1,"p2_students":22,"p2_rooms":1,"p3_students":14,"p3_rooms":1,"p4_students":12,"p4_rooms":1,"p5_students":14,"p5_rooms":1,"p6_students":10,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":43,"total_female":64,"total_students":107,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010026","school_name":"บ้านนาป่าแปก","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":23,"k1_rooms":1,"k2_students":15,"k2_rooms":1,"p1_students":15,"p1_rooms":1,"p2_students":14,"p2_rooms":1,"p3_students":27,"p3_rooms":2,"p4_students":16,"p4_rooms":1,"p5_students":22,"p5_rooms":1,"p6_students":37,"p6_rooms":2,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":85,"total_female":84,"total_students":169,"total_rooms":10},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010027","school_name":"บ้านรักไทย","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":49,"k1_rooms":2,"k2_students":41,"k2_rooms":2,"p1_students":43,"p1_rooms":2,"p2_students":45,"p2_rooms":2,"p3_students":28,"p3_rooms":1,"p4_students":40,"p4_rooms":1,"p5_students":36,"p5_rooms":1,"p6_students":36,"p6_rooms":1,"m1_students":23,"m1_rooms":1,"m2_students":26,"m2_rooms":1,"m3_students":28,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":194,"total_female":201,"total_students":395,"total_rooms":15},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010028","school_name":"บ้านห้วยโป่งอ่อน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":2,"k2_rooms":1,"p1_students":3,"p1_rooms":1,"p2_students":2,"p2_rooms":1,"p3_students":3,"p3_rooms":1,"p4_students":3,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":1,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":15,"total_female":11,"total_students":26,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010029","school_name":"ชุมชนบ้านหมอกจำแป่","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":2,"k1_rooms":1,"k2_students":14,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":21,"p2_rooms":1,"p3_students":14,"p3_rooms":1,"p4_students":12,"p4_rooms":1,"p5_students":11,"p5_rooms":1,"p6_students":22,"p6_rooms":1,"m1_students":43,"m1_rooms":1,"m2_students":46,"m2_rooms":2,"m3_students":25,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":123,"total_female":96,"total_students":219,"total_rooms":12},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010030","school_name":"บ้านแม่สะงา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":11,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":2,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":20,"total_female":30,"total_students":50,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010034","school_name":"บ้านห้วยปมฝาด","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":3,"k1_rooms":1,"k2_students":2,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":0,"p3_rooms":0,"p4_students":3,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":0,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":8,"total_female":11,"total_students":19,"total_rooms":6},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010035","school_name":"บ้านห้วยปูลิง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":3,"k1_rooms":1,"k2_students":8,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":4,"p2_rooms":1,"p3_students":4,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":3,"m1_rooms":1,"m2_students":4,"m2_rooms":1,"m3_students":4,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":32,"total_female":23,"total_students":55,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010037","school_name":"บ้านห้วยปูเลย","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":0,"k2_rooms":0,"p1_students":3,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":18,"total_female":23,"total_students":41,"total_rooms":7},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010038","school_name":"บ้านห้วยตอง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":2,"k1_rooms":1,"k2_students":10,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":4,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":10,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":22,"total_female":22,"total_students":44,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010039","school_name":"บ้านหัวน้ำแม่ฮ่องสอน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":2,"k0_rooms":1,"k1_students":2,"k1_rooms":1,"k2_students":0,"k2_rooms":0,"p1_students":0,"p1_rooms":0,"p2_students":0,"p2_rooms":0,"p3_students":0,"p3_rooms":0,"p4_students":0,"p4_rooms":0,"p5_students":2,"p5_rooms":1,"p6_students":0,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":3,"total_female":3,"total_students":6,"total_rooms":3},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010040","school_name":"บ้านห้วยโป่ง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":25,"total_female":17,"total_students":42,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010041","school_name":"บ้านยอดดอยวิทยา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":12,"k1_rooms":2,"k2_students":17,"k2_rooms":2,"p1_students":14,"p1_rooms":2,"p2_students":18,"p2_rooms":1,"p3_students":12,"p3_rooms":2,"p4_students":16,"p4_rooms":1,"p5_students":16,"p5_rooms":2,"p6_students":8,"p6_rooms":2,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":52,"total_female":61,"total_students":113,"total_rooms":14},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010042","school_name":"บ้านกลาง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":1,"k1_students":6,"k1_rooms":1,"k2_students":2,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":4,"p2_rooms":1,"p3_students":2,"p3_rooms":1,"p4_students":3,"p4_rooms":1,"p5_students":6,"p5_rooms":1,"p6_students":2,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":12,"total_female":20,"total_students":32,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010043","school_name":"บ้านแก่นฟ้า","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":6,"p1_rooms":1,"p2_students":5,"p2_rooms":1,"p3_students":12,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":10,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":28,"total_female":26,"total_students":54,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010044","school_name":"บ้านป่าลาน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":13,"k1_rooms":1,"k2_students":16,"k2_rooms":1,"p1_students":12,"p1_rooms":1,"p2_students":17,"p2_rooms":1,"p3_students":14,"p3_rooms":1,"p4_students":16,"p4_rooms":1,"p5_students":21,"p5_rooms":1,"p6_students":18,"p6_rooms":1,"m1_students":28,"m1_rooms":1,"m2_students":23,"m2_rooms":1,"m3_students":17,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":100,"total_female":95,"total_students":195,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010045","school_name":"บ้านห้วยช่างคำ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":2,"k0_rooms":1,"k1_students":0,"k1_rooms":0,"k2_students":4,"k2_rooms":1,"p1_students":1,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":3,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":11,"total_female":20,"total_students":31,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010046","school_name":"เสรีวิทยา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":8,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":13,"p2_rooms":1,"p3_students":12,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":10,"p6_rooms":1,"m1_students":18,"m1_rooms":1,"m2_students":16,"m2_rooms":1,"m3_students":17,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":68,"total_female":64,"total_students":132,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010047","school_name":"บ้านไม้ซางหนาม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":4,"k0_rooms":1,"k1_students":3,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":8,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":0,"p4_rooms":0,"p5_students":5,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":26,"total_female":18,"total_students":44,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010048","school_name":"บ้านแม่จ๋า","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":3,"k1_rooms":1,"k2_students":5,"k2_rooms":1,"p1_students":7,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":0,"p5_rooms":0,"p6_students":6,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":17,"total_female":19,"total_students":36,"total_rooms":7},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010049","school_name":"บ้านหนองเขียว","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":13,"k1_rooms":1,"k2_students":14,"k2_rooms":1,"p1_students":12,"p1_rooms":1,"p2_students":15,"p2_rooms":1,"p3_students":12,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":9,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":48,"total_female":43,"total_students":91,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010050","school_name":"บ้านห้วยผา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":14,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":16,"p5_rooms":1,"p6_students":14,"p6_rooms":1,"m1_students":19,"m1_rooms":1,"m2_students":14,"m2_rooms":1,"m3_students":8,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":63,"total_female":62,"total_students":125,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010051","school_name":"ไทยรัฐวิทยา 99 (บ้านแม่สุยะ)","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":16,"k1_rooms":2,"k2_students":9,"k2_rooms":2,"p1_students":24,"p1_rooms":2,"p2_students":25,"p2_rooms":2,"p3_students":29,"p3_rooms":2,"p4_students":23,"p4_rooms":2,"p5_students":17,"p5_rooms":2,"p6_students":26,"p6_rooms":2,"m1_students":23,"m1_rooms":1,"m2_students":25,"m2_rooms":1,"m3_students":18,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":103,"total_female":132,"total_students":235,"total_rooms":19},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010052","school_name":"บ้านนาปลาจาด","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":3,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":9,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":26,"total_female":23,"total_students":49,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010053","school_name":"บ้านห้วยผึ้ง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":1,"k1_students":5,"k1_rooms":1,"k2_students":7,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":13,"p3_rooms":1,"p4_students":9,"p4_rooms":1,"p5_students":6,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":35,"total_female":30,"total_students":65,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010054","school_name":"บ้านคาหาน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":4,"k0_rooms":1,"k1_students":6,"k1_rooms":1,"k2_students":7,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":10,"p2_rooms":1,"p3_students":13,"p3_rooms":1,"p4_students":17,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":11,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":36,"total_female":53,"total_students":89,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010057","school_name":"ขุนยวม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":27,"k1_rooms":1,"k2_students":25,"k2_rooms":1,"p1_students":54,"p1_rooms":2,"p2_students":41,"p2_rooms":2,"p3_students":73,"p3_rooms":3,"p4_students":78,"p4_rooms":3,"p5_students":58,"p5_rooms":3,"p6_students":69,"p6_rooms":3,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":217,"total_female":208,"total_students":425,"total_rooms":18},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010058","school_name":"อนุบาลขุนยวม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":36,"k1_rooms":1,"k2_students":22,"k2_rooms":1,"p1_students":58,"p1_rooms":2,"p2_students":23,"p2_rooms":1,"p3_students":25,"p3_rooms":1,"p4_students":22,"p4_rooms":1,"p5_students":42,"p5_rooms":2,"p6_students":25,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":150,"total_female":103,"total_students":253,"total_rooms":10},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010059","school_name":"บ้านแม่สุริน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":4,"k1_rooms":2,"k2_students":8,"k2_rooms":2,"p1_students":9,"p1_rooms":3,"p2_students":4,"p2_rooms":2,"p3_students":1,"p3_rooms":1,"p4_students":8,"p4_rooms":3,"p5_students":5,"p5_rooms":2,"p6_students":14,"p6_rooms":3,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":21,"total_female":32,"total_students":53,"total_rooms":18},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010061","school_name":"บ้านแม่สะเป่ใต้","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":11,"p4_rooms":1,"p5_students":10,"p5_rooms":1,"p6_students":6,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":31,"total_female":31,"total_students":62,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010063","school_name":"ชุมชนบ้านเมืองปอน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":13,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":18,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":7,"p5_rooms":1,"p6_students":15,"p6_rooms":1,"m1_students":10,"m1_rooms":1,"m2_students":20,"m2_rooms":1,"m3_students":29,"m3_rooms":2,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":85,"total_female":56,"total_students":141,"total_rooms":12},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010065","school_name":"บ้านท่าหินส้ม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":1,"k0_rooms":1,"k1_students":1,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":3,"p1_rooms":1,"p2_students":5,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":16,"total_female":19,"total_students":35,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010066","school_name":"บ้านหนองแห้ง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":7,"k2_rooms":1,"p1_students":7,"p1_rooms":1,"p2_students":8,"p2_rooms":1,"p3_students":11,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":15,"m1_rooms":1,"m2_students":22,"m2_rooms":1,"m3_students":18,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":69,"total_female":45,"total_students":114,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010067","school_name":"บ้านแม่ลาก๊ะ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":1,"k1_students":2,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":4,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":4,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":11,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":30,"total_female":17,"total_students":47,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010068","school_name":"บ้านแม่โข่จู","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":2,"k0_rooms":1,"k1_students":2,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":2,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":20,"total_female":13,"total_students":33,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010069","school_name":"บ้านมะหินหลวง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":10,"p3_rooms":1,"p4_students":3,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":28,"total_female":29,"total_students":57,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010070","school_name":"บ้านแม่กิ๊","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":10,"k2_rooms":1,"p1_students":13,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":11,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":13,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":40,"total_female":41,"total_students":81,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010071","school_name":"บ้านห้วยส้าน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":2,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":8,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":9,"p4_rooms":1,"p5_students":6,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":21,"total_female":23,"total_students":44,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010072","school_name":"ห้วยต้นนุ่นวิทยา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":2,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":18,"total_female":16,"total_students":34,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010073","school_name":"บ้านห้วยนา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":29,"total_female":23,"total_students":52,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010074","school_name":"ต.ช.ด.บำรุงที่ 60","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":7,"k2_rooms":1,"p1_students":6,"p1_rooms":1,"p2_students":1,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":3,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":22,"total_female":21,"total_students":43,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010076","school_name":"ชุมชนต่อแพวิทยา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":11,"k2_rooms":1,"p1_students":18,"p1_rooms":1,"p2_students":17,"p2_rooms":1,"p3_students":24,"p3_rooms":1,"p4_students":23,"p4_rooms":2,"p5_students":10,"p5_rooms":1,"p6_students":9,"p6_rooms":1,"m1_students":6,"m1_rooms":1,"m2_students":4,"m2_rooms":1,"m3_students":7,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":71,"total_female":67,"total_students":138,"total_rooms":12},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010078","school_name":"บ้านหัวปอน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":3,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":3,"p1_rooms":1,"p2_students":4,"p2_rooms":1,"p3_students":0,"p3_rooms":0,"p4_students":2,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":0,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":11,"total_female":8,"total_students":19,"total_rooms":6},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010079","school_name":"บ้านแม่หาด","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":2,"k1_rooms":1,"k2_students":1,"k2_rooms":1,"p1_students":1,"p1_rooms":1,"p2_students":0,"p2_rooms":0,"p3_students":2,"p3_rooms":1,"p4_students":2,"p4_rooms":1,"p5_students":0,"p5_rooms":0,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":6,"total_female":7,"total_students":13,"total_rooms":6},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010080","school_name":"บ้านแม่ออ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":1,"k1_students":2,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":1,"p1_rooms":1,"p2_students":2,"p2_rooms":1,"p3_students":1,"p3_rooms":1,"p4_students":0,"p4_rooms":0,"p5_students":5,"p5_rooms":1,"p6_students":0,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":10,"total_female":7,"total_students":17,"total_rooms":7},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010081","school_name":"บ้านหว่าโน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":27,"total_female":21,"total_students":48,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010082","school_name":"บ้านแม่แจ๊ะ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":4,"p3_rooms":1,"p4_students":2,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":18,"total_female":14,"total_students":32,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010083","school_name":"บ้านแม่โกปี่","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":7,"p1_rooms":1,"p2_students":1,"p2_rooms":1,"p3_students":2,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":6,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":27,"total_female":16,"total_students":43,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010084","school_name":"บ้านปางตอง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":14,"k1_rooms":1,"k2_students":11,"k2_rooms":1,"p1_students":14,"p1_rooms":1,"p2_students":21,"p2_rooms":1,"p3_students":15,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":16,"p5_rooms":1,"p6_students":10,"p6_rooms":1,"m1_students":17,"m1_rooms":1,"m2_students":9,"m2_rooms":1,"m3_students":22,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":101,"total_female":56,"total_students":157,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010085","school_name":"บ้านแม่อูคอ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":20,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":23,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":12,"p4_rooms":1,"p5_students":6,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":44,"total_female":48,"total_students":92,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010086","school_name":"บ้านแม่อูคอหลวง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":1,"k1_rooms":1,"k2_students":2,"k2_rooms":1,"p1_students":2,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":13,"total_female":17,"total_students":30,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010087","school_name":"บ้านหัวแม่สุริน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":4,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":7,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":25,"total_female":22,"total_students":47,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010088","school_name":"บ้านพัฒนา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":8,"k1_rooms":1,"k2_students":8,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":8,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":13,"p5_rooms":1,"p6_students":9,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":39,"total_female":28,"total_students":67,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010089","school_name":"บ้านนางิ้ว","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":4,"k1_rooms":1,"k2_students":0,"k2_rooms":0,"p1_students":2,"p1_rooms":1,"p2_students":1,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":1,"p4_rooms":1,"p5_students":0,"p5_rooms":0,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":12,"total_female":4,"total_students":16,"total_rooms":6},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010090","school_name":"บ้านคำสุข","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":2,"k2_rooms":1,"p1_students":6,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":3,"p3_rooms":1,"p4_students":4,"p4_rooms":1,"p5_students":2,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":13,"total_female":17,"total_students":30,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010091","school_name":"บ้านทุ่งยาว","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":15,"k1_rooms":1,"k2_students":19,"k2_rooms":1,"p1_students":23,"p1_rooms":1,"p2_students":25,"p2_rooms":1,"p3_students":12,"p3_rooms":1,"p4_students":18,"p4_rooms":1,"p5_students":23,"p5_rooms":1,"p6_students":15,"p6_rooms":1,"m1_students":14,"m1_rooms":1,"m2_students":8,"m2_rooms":1,"m3_students":15,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":88,"total_female":99,"total_students":187,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010092","school_name":"บ้านทุ่งโป่งมิตรภาพที่ 78","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":15,"p1_rooms":1,"p2_students":17,"p2_rooms":1,"p3_students":18,"p3_rooms":1,"p4_students":18,"p4_rooms":1,"p5_students":17,"p5_rooms":1,"p6_students":17,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":58,"total_female":59,"total_students":117,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010094","school_name":"บ้านแพมบก","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":4,"k0_rooms":1,"k1_students":3,"k1_rooms":1,"k2_students":0,"k2_rooms":0,"p1_students":5,"p1_rooms":1,"p2_students":0,"p2_rooms":0,"p3_students":2,"p3_rooms":1,"p4_students":2,"p4_rooms":1,"p5_students":3,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":12,"total_female":10,"total_students":22,"total_rooms":7},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010096","school_name":"บ้านสบแพม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":4,"k1_rooms":1,"k2_students":1,"k2_rooms":1,"p1_students":3,"p1_rooms":1,"p2_students":2,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":3,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":18,"total_female":12,"total_students":30,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010097","school_name":"บ้านแม่อีแลบ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":4,"k0_rooms":1,"k1_students":9,"k1_rooms":1,"k2_students":8,"k2_rooms":1,"p1_students":9,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":3,"p3_rooms":1,"p4_students":2,"p4_rooms":1,"p5_students":1,"p5_rooms":1,"p6_students":0,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":15,"total_female":24,"total_students":39,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010099","school_name":"บ้านปางปึงราษฎร์บำรุง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":1,"k0_rooms":1,"k1_students":5,"k1_rooms":1,"k2_students":2,"k2_rooms":1,"p1_students":2,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":1,"p3_rooms":1,"p4_students":2,"p4_rooms":1,"p5_students":3,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":13,"total_female":11,"total_students":24,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010101","school_name":"บ้านแม่เหมืองหลวง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":6,"p1_rooms":1,"p2_students":5,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":13,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":14,"p6_rooms":1,"m1_students":13,"m1_rooms":1,"m2_students":4,"m2_rooms":1,"m3_students":4,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":57,"total_female":31,"total_students":88,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010102","school_name":"บ้านโป่งสา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":4,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":10,"p6_rooms":1,"m1_students":12,"m1_rooms":1,"m2_students":10,"m2_rooms":1,"m3_students":19,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":41,"total_female":51,"total_students":92,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010104","school_name":"ปางตองประชาสรรค์","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":7,"k0_rooms":1,"k1_students":5,"k1_rooms":1,"k2_students":5,"k2_rooms":1,"p1_students":10,"p1_rooms":1,"p2_students":2,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":10,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":30,"total_female":32,"total_students":62,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010105","school_name":"บ้านขุนสาใน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":20,"k1_rooms":1,"k2_students":25,"k2_rooms":1,"p1_students":12,"p1_rooms":1,"p2_students":25,"p2_rooms":1,"p3_students":16,"p3_rooms":1,"p4_students":18,"p4_rooms":1,"p5_students":16,"p5_rooms":1,"p6_students":24,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":91,"total_female":65,"total_students":156,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010106","school_name":"บ้านแกงหอม สาขาบ้านม้ง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":10,"k2_rooms":1,"p1_students":11,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":12,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":34,"total_female":36,"total_students":70,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010109","school_name":"บ้านสบสา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":1,"k1_students":6,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":3,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":32,"total_female":17,"total_students":49,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010110","school_name":"บ้านเมืองแปง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":17,"k1_rooms":1,"k2_students":13,"k2_rooms":1,"p1_students":14,"p1_rooms":1,"p2_students":18,"p2_rooms":1,"p3_students":17,"p3_rooms":1,"p4_students":13,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":35,"m1_rooms":2,"m2_students":42,"m2_rooms":2,"m3_students":46,"m3_rooms":2,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":125,"total_female":109,"total_students":234,"total_rooms":14},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010111","school_name":"บ้านผาสำราญ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":8,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":10,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":16,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":14,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":50,"total_female":34,"total_students":84,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010112","school_name":"บ้านห้วยหมีศรีสวัสดิ์","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":3,"k1_rooms":1,"k2_students":1,"k2_rooms":1,"p1_students":1,"p1_rooms":1,"p2_students":5,"p2_rooms":1,"p3_students":1,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":0,"p5_rooms":0,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":9,"total_female":13,"total_students":22,"total_rooms":7},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010113","school_name":"บ้านแกงหอม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":8,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":4,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":28,"total_female":16,"total_students":44,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010114","school_name":"บ้านแม่นาเติง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":9,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":11,"p1_rooms":1,"p2_students":8,"p2_rooms":1,"p3_students":16,"p3_rooms":1,"p4_students":11,"p4_rooms":1,"p5_students":14,"p5_rooms":1,"p6_students":12,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":50,"total_female":40,"total_students":90,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010117","school_name":"บ้านปางแปก","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":12,"k1_rooms":1,"k2_students":11,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":10,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":15,"p4_rooms":1,"p5_students":15,"p5_rooms":1,"p6_students":18,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":52,"total_female":44,"total_students":96,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010118","school_name":"บ้านไทรงาม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":4,"k1_rooms":1,"k2_students":5,"k2_rooms":1,"p1_students":2,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":3,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":21,"total_female":16,"total_students":37,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010119","school_name":"บ้านดอยผีลู","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":12,"k1_rooms":1,"k2_students":11,"k2_rooms":1,"p1_students":13,"p1_rooms":1,"p2_students":16,"p2_rooms":1,"p3_students":15,"p3_rooms":1,"p4_students":9,"p4_rooms":1,"p5_students":11,"p5_rooms":1,"p6_students":12,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":51,"total_female":48,"total_students":99,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010120","school_name":"บ้านดอยผีลู สาขาบ้านในของ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":4,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":8,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":7,"p4_rooms":1,"p5_students":2,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":23,"total_female":20,"total_students":43,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010122","school_name":"บ้านหมอแปง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":12,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":13,"p1_rooms":1,"p2_students":12,"p2_rooms":1,"p3_students":13,"p3_rooms":1,"p4_students":17,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":14,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":50,"total_female":55,"total_students":105,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010123","school_name":"บ้านป่ายาง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":10,"p1_rooms":1,"p2_students":8,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":10,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":34,"total_female":30,"total_students":64,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010125","school_name":"บ้านน้ำปลามุง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":3,"k1_rooms":1,"k2_students":5,"k2_rooms":1,"p1_students":3,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":3,"p4_rooms":1,"p5_students":2,"p5_rooms":1,"p6_students":1,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":17,"total_female":12,"total_students":29,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010127","school_name":"ชุมชนบ้านแม่ฮี้","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":23,"k1_rooms":1,"k2_students":21,"k2_rooms":1,"p1_students":25,"p1_rooms":1,"p2_students":33,"p2_rooms":2,"p3_students":30,"p3_rooms":2,"p4_students":24,"p4_rooms":1,"p5_students":27,"p5_rooms":1,"p6_students":26,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":111,"total_female":98,"total_students":209,"total_rooms":10},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010128","school_name":"บ้านแม่ปิง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":11,"k1_rooms":1,"k2_students":8,"k2_rooms":1,"p1_students":11,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":11,"p5_rooms":1,"p6_students":22,"p6_rooms":1,"m1_students":12,"m1_rooms":1,"m2_students":5,"m2_rooms":1,"m3_students":10,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":58,"total_female":56,"total_students":114,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010129","school_name":"อนุบาลปาย (เวียงใต้)","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":72,"k1_rooms":3,"k2_students":83,"k2_rooms":3,"p1_students":75,"p1_rooms":3,"p2_students":59,"p2_rooms":3,"p3_students":92,"p3_rooms":4,"p4_students":94,"p4_rooms":3,"p5_students":80,"p5_rooms":3,"p6_students":91,"p6_rooms":3,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":335,"total_female":311,"total_students":646,"total_rooms":25},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010130","school_name":"บ้านน้ำฮู","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":24,"k1_rooms":1,"k2_students":29,"k2_rooms":1,"p1_students":29,"p1_rooms":2,"p2_students":33,"p2_rooms":2,"p3_students":30,"p3_rooms":1,"p4_students":39,"p4_rooms":1,"p5_students":33,"p5_rooms":1,"p6_students":33,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":126,"total_female":124,"total_students":250,"total_rooms":10},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010131","school_name":"บ้านใหม่สหสัมพันธ์","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":6,"k0_rooms":1,"k1_students":12,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":12,"p1_rooms":1,"p2_students":16,"p2_rooms":1,"p3_students":21,"p3_rooms":1,"p4_students":17,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":11,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":67,"total_female":52,"total_students":119,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010132","school_name":"บ้านเวียงเหนือ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":13,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":23,"p1_rooms":1,"p2_students":23,"p2_rooms":1,"p3_students":19,"p3_rooms":1,"p4_students":15,"p4_rooms":1,"p5_students":12,"p5_rooms":1,"p6_students":20,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":67,"total_female":70,"total_students":137,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010133","school_name":"สังวาลย์วิทย์ 3","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":12,"k1_rooms":1,"k2_students":26,"k2_rooms":1,"p1_students":21,"p1_rooms":1,"p2_students":15,"p2_rooms":1,"p3_students":21,"p3_rooms":1,"p4_students":21,"p4_rooms":1,"p5_students":26,"p5_rooms":1,"p6_students":17,"p6_rooms":1,"m1_students":28,"m1_rooms":1,"m2_students":24,"m2_rooms":1,"m3_students":17,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":127,"total_female":101,"total_students":228,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010135","school_name":"บ้านเมืองแพม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":5,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":11,"p4_rooms":1,"p5_students":11,"p5_rooms":1,"p6_students":13,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":30,"total_female":35,"total_students":65,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010136","school_name":"บ้านถ้ำลอด","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":11,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":16,"p1_rooms":1,"p2_students":25,"p2_rooms":1,"p3_students":16,"p3_rooms":1,"p4_students":19,"p4_rooms":1,"p5_students":20,"p5_rooms":1,"p6_students":15,"p6_rooms":1,"m1_students":19,"m1_rooms":1,"m2_students":19,"m2_rooms":1,"m3_students":12,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":92,"total_female":86,"total_students":178,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010137","school_name":"บ้านผามอน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":7,"k0_rooms":1,"k1_students":8,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":4,"p2_rooms":1,"p3_students":1,"p3_rooms":1,"p4_students":10,"p4_rooms":1,"p5_students":6,"p5_rooms":1,"p6_students":10,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":23,"total_female":32,"total_students":55,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010138","school_name":"บ้านห้วยแห้ง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":8,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":10,"p1_rooms":1,"p2_students":13,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":12,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":40,"total_female":30,"total_students":70,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010139","school_name":"บ้านวนาหลวง","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":13,"k1_rooms":1,"k2_students":11,"k2_rooms":1,"p1_students":11,"p1_rooms":1,"p2_students":14,"p2_rooms":1,"p3_students":17,"p3_rooms":1,"p4_students":9,"p4_rooms":1,"p5_students":17,"p5_rooms":1,"p6_students":20,"p6_rooms":1,"m1_students":19,"m1_rooms":1,"m2_students":15,"m2_rooms":1,"m3_students":14,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":74,"total_female":86,"total_students":160,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010140","school_name":"บ้านนาปู่ป้อม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":23,"k1_rooms":2,"k2_students":19,"k2_rooms":2,"p1_students":18,"p1_rooms":2,"p2_students":17,"p2_rooms":2,"p3_students":19,"p3_rooms":2,"p4_students":23,"p4_rooms":2,"p5_students":12,"p5_rooms":2,"p6_students":23,"p6_rooms":2,"m1_students":6,"m1_rooms":1,"m2_students":12,"m2_rooms":1,"m3_students":4,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":99,"total_female":77,"total_students":176,"total_rooms":19},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010141","school_name":"บ้านนาปู่ป้อม สาขาทุ่งสาแล","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":3,"k1_rooms":1,"k2_students":0,"k2_rooms":0,"p1_students":5,"p1_rooms":1,"p2_students":3,"p2_rooms":1,"p3_students":4,"p3_rooms":1,"p4_students":1,"p4_rooms":1,"p5_students":1,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":10,"total_female":12,"total_students":22,"total_rooms":7},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010142","school_name":"บ้านน้ำฮูผาเสื่อ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":1,"k1_students":1,"k1_rooms":1,"k2_students":3,"k2_rooms":1,"p1_students":1,"p1_rooms":1,"p2_students":2,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":1,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":10,"total_female":16,"total_students":26,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010143","school_name":"บ้านซอแบะ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":13,"k1_rooms":1,"k2_students":12,"k2_rooms":1,"p1_students":12,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":10,"p3_rooms":1,"p4_students":15,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":5,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":53,"total_female":32,"total_students":85,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010144","school_name":"บ้านปางบอนวัฒนาคาร","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":4,"k1_rooms":1,"k2_students":5,"k2_rooms":1,"p1_students":3,"p1_rooms":1,"p2_students":5,"p2_rooms":1,"p3_students":2,"p3_rooms":1,"p4_students":4,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":6,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":20,"total_female":17,"total_students":37,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010145","school_name":"บ้านทุ่งหลวงวัฒนาคาร","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":13,"k1_rooms":1,"k2_students":8,"k2_rooms":1,"p1_students":6,"p1_rooms":1,"p2_students":10,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":9,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":7,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":35,"total_female":34,"total_students":69,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010146","school_name":"บ้านแม่ละนา","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":6,"k1_rooms":1,"k2_students":9,"k2_rooms":1,"p1_students":10,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":4,"p4_rooms":1,"p5_students":15,"p5_rooms":1,"p6_students":12,"p6_rooms":1,"m1_students":11,"m1_rooms":1,"m2_students":4,"m2_rooms":1,"m3_students":10,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":45,"total_female":51,"total_students":96,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010147","school_name":"บ้านจ่าโบ่","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":7,"k0_rooms":1,"k1_students":5,"k1_rooms":1,"k2_students":10,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":7,"p5_rooms":1,"p6_students":2,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":29,"total_female":30,"total_students":59,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010148","school_name":"บ้านปางคาม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":22,"k1_rooms":1,"k2_students":17,"k2_rooms":2,"p1_students":36,"p1_rooms":2,"p2_students":24,"p2_rooms":1,"p3_students":24,"p3_rooms":1,"p4_students":15,"p4_rooms":1,"p5_students":18,"p5_rooms":1,"p6_students":19,"p6_rooms":1,"m1_students":17,"m1_rooms":1,"m2_students":15,"m2_rooms":1,"m3_students":17,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":110,"total_female":114,"total_students":224,"total_rooms":13},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010149","school_name":"บ้านยาป่าแหน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":6,"k0_rooms":1,"k1_students":7,"k1_rooms":1,"k2_students":7,"k2_rooms":1,"p1_students":14,"p1_rooms":1,"p2_students":6,"p2_rooms":1,"p3_students":9,"p3_rooms":1,"p4_students":11,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":2,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":42,"total_female":29,"total_students":71,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010151","school_name":"บ้านห้วยเฮี๊ยะ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":6,"k0_rooms":1,"k1_students":2,"k1_rooms":1,"k2_students":8,"k2_rooms":1,"p1_students":7,"p1_rooms":1,"p2_students":12,"p2_rooms":1,"p3_students":8,"p3_rooms":1,"p4_students":8,"p4_rooms":1,"p5_students":8,"p5_rooms":1,"p6_students":9,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":33,"total_female":35,"total_students":68,"total_rooms":9},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010152","school_name":"อนุบาลปางมะผ้า","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":25,"k0_rooms":3,"k1_students":73,"k1_rooms":3,"k2_students":78,"k2_rooms":3,"p1_students":75,"p1_rooms":3,"p2_students":59,"p2_rooms":2,"p3_students":89,"p3_rooms":3,"p4_students":69,"p4_rooms":3,"p5_students":78,"p5_rooms":3,"p6_students":68,"p6_rooms":3,"m1_students":60,"m1_rooms":3,"m2_students":47,"m2_rooms":2,"m3_students":48,"m3_rooms":2,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":390,"total_female":379,"total_students":769,"total_rooms":33},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010153","school_name":"บ้านน้ำริน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":10,"k1_rooms":1,"k2_students":11,"k2_rooms":1,"p1_students":5,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":5,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":11,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":31,"total_female":32,"total_students":63,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010154","school_name":"ศูนย์ปางมะผ้าในโครงการตามพระราชดำริ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":4,"k0_rooms":1,"k1_students":3,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":4,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":4,"p3_rooms":1,"p4_students":6,"p4_rooms":1,"p5_students":3,"p5_rooms":1,"p6_students":3,"p6_rooms":1,"m1_students":9,"m1_rooms":1,"m2_students":3,"m2_rooms":1,"m3_students":3,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":29,"total_female":24,"total_students":53,"total_rooms":12},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010155","school_name":"บ้านลุกป่าก๊อ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":7,"k1_rooms":1,"k2_students":4,"k2_rooms":1,"p1_students":7,"p1_rooms":1,"p2_students":9,"p2_rooms":1,"p3_students":6,"p3_rooms":1,"p4_students":16,"p4_rooms":1,"p5_students":9,"p5_rooms":1,"p6_students":4,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":26,"total_female":36,"total_students":62,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010156","school_name":"บ้านกึ้ดสามสิบ","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":12,"k1_rooms":1,"k2_students":14,"k2_rooms":1,"p1_students":7,"p1_rooms":1,"p2_students":7,"p2_rooms":1,"p3_students":7,"p3_rooms":1,"p4_students":3,"p4_rooms":1,"p5_students":7,"p5_rooms":1,"p6_students":8,"p6_rooms":1,"m1_students":5,"m1_rooms":1,"m2_students":6,"m2_rooms":1,"m3_students":6,"m3_rooms":1,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":45,"total_female":37,"total_students":82,"total_rooms":11},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010158","school_name":"บ้านใหม่ห้วยหวาย","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":8,"k1_rooms":1,"k2_students":6,"k2_rooms":1,"p1_students":6,"p1_rooms":1,"p2_students":5,"p2_rooms":1,"p3_students":4,"p3_rooms":1,"p4_students":5,"p4_rooms":1,"p5_students":5,"p5_rooms":1,"p6_students":9,"p6_rooms":1,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":22,"total_female":26,"total_students":48,"total_rooms":8},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010159","school_name":"โรงเรียนเขตพื้นที่การศึกษาอำเภอเมืองแม่ฮ่องสอน","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":3,"k0_rooms":0,"k1_students":7,"k1_rooms":0,"k2_students":5,"k2_rooms":0,"p1_students":16,"p1_rooms":0,"p2_students":6,"p2_rooms":0,"p3_students":9,"p3_rooms":0,"p4_students":5,"p4_rooms":0,"p5_students":9,"p5_rooms":0,"p6_students":9,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":40,"total_female":29,"total_students":69,"total_rooms":0},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010160","school_name":"เขตพื้นที่การศึกษาอำเภอขุนยวม","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":2,"k0_rooms":0,"k1_students":16,"k1_rooms":0,"k2_students":21,"k2_rooms":0,"p1_students":25,"p1_rooms":0,"p2_students":26,"p2_rooms":0,"p3_students":8,"p3_rooms":0,"p4_students":17,"p4_rooms":0,"p5_students":14,"p5_rooms":0,"p6_students":18,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":78,"total_female":69,"total_students":147,"total_rooms":0},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010161","school_name":"เขตพื้นที่การศึกษาอำเภอปาย","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":0,"k0_rooms":0,"k1_students":10,"k1_rooms":0,"k2_students":16,"k2_rooms":0,"p1_students":18,"p1_rooms":0,"p2_students":17,"p2_rooms":0,"p3_students":19,"p3_rooms":0,"p4_students":21,"p4_rooms":0,"p5_students":17,"p5_rooms":0,"p6_students":19,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":79,"total_female":58,"total_students":137,"total_rooms":0},{"semester":"2569-2","district_code":"58010000","district_name":"สพป.แม่ฮ่องสอน เขต 1","school_code":"58010162","school_name":"เขตพื้นที่การศึกษาอำเภอปางมะผ้า","source_filename":"2569-2-schoolmis-58010000.csv","k0_students":12,"k0_rooms":0,"k1_students":19,"k1_rooms":0,"k2_students":26,"k2_rooms":0,"p1_students":22,"p1_rooms":0,"p2_students":19,"p2_rooms":0,"p3_students":25,"p3_rooms":0,"p4_students":21,"p4_rooms":0,"p5_students":13,"p5_rooms":0,"p6_students":28,"p6_rooms":0,"m1_students":0,"m1_rooms":0,"m2_students":0,"m2_rooms":0,"m3_students":0,"m3_rooms":0,"m4_students":0,"m4_rooms":0,"m5_students":0,"m5_rooms":0,"m6_students":0,"m6_rooms":0,"total_male":88,"total_female":97,"total_students":185,"total_rooms":0}];

const THAI_MONTHS = [
  { value: 1, label: 'มกราคม', short: 'ม.ค.' },
  { value: 2, label: 'กุมภาพันธ์', short: 'ก.พ.' },
  { value: 3, label: 'มีนาคม', short: 'มี.ค.' },
  { value: 4, label: 'เมษายน', short: 'เม.ย.' },
  { value: 5, label: 'พฤษภาคม', short: 'พ.ค.' },
  { value: 6, label: 'มิถุนายน', short: 'มิ.ย.' },
  { value: 7, label: 'กรกฎาคม', short: 'ก.ค.' },
  { value: 8, label: 'สิงหาคม', short: 'ส.ค.' },
  { value: 9, label: 'กันยายน', short: 'ก.ย.' },
  { value: 10, label: 'ตุลาคม', short: 'ต.ค.' },
  { value: 11, label: 'พฤศจิกายน', short: 'พ.ย.' },
  { value: 12, label: 'ธันวาคม', short: 'ธ.ค.' },
] as const;

interface SchoolStaffingRecord {
  seq_no: number;
  is_flagged: boolean;
  school_code: string;
  school_name: string;
  location_raw: string;
  subdistrict: string;
  district: string;
  province: string;
  school_size: string;
  school_type: string;
  project_name: string;
  special_feature: string;
  students_count: number;
  classrooms_count: number;
  actual_director: number;
  actual_deputy: number;
  actual_teacher: number;
  actual_total: number;
  j18_paid_director: number;
  j18_paid_deputy: number;
  j18_paid_teacher: number;
  j18_paid_total: number;
  j18_calc_director: number;
  j18_calc_deputy: number;
  j18_calc_teacher: number;
  j18_calc_total: number;
  criteria_director: number;
  criteria_deputy: number;
  criteria_teacher: number;
  criteria_total: number;
  diff_director: number;
  diff_deputy: number;
  diff_teacher: number;
  diff_total: number;
  diff_teacher_pct: number;
  retire_director: number;
  retire_deputy: number;
  retire_teacher: number;
  retire_total: number;
  post_retire_director: number;
  post_retire_deputy: number;
  post_retire_teacher: number;
  post_retire_total: number;
  post_retire_pct: number;
  secondment_out: number;
  secondment_in: number;
  royal_decree_teacher: number;
  contract_teacher: number;
}

interface ReportPeriod {
  id: string;
  buddhist_year: number;
  month_number: number;
  month_label: string;
  period_note: string;
  source_filename: string;
  total_schools: number;
  total_students: number;
  total_classrooms: number;
  total_actual_staff: number;
  total_j18_calc: number;
  total_criteria: number;
  net_diff: number;
  net_diff_pct: number;
  created_at?: string;
  updated_at?: string;
}

interface SupabaseStatus {
  configured: boolean;
  tablesReady: boolean;
  studentBreakdownReady?: boolean;
  overallStateReady?: boolean;
  meetingRoundsReady?: boolean;
  activityLogReady?: boolean;
  workloadStateReady?: boolean;
  positionNumbersReady?: boolean;
  positionNumbersTableReady?: boolean;
  positionNumbersColumnsReady?: boolean;
  mode: 'supabase' | 'preview';
  message: string;
  diagnostic?: {
    urlValid: boolean;
    urlNote: string;
    keySource: 'SUPABASE_SERVICE_ROLE_KEY' | 'SUPABASE_ANON_KEY' | 'none';
    keyKind: string;
    httpStatus?: number;
    errorCode?: string;
    errorDetail?: string;
  };
}

const FALLBACK_SCHEMA_SQL = `-- Supabase PostgreSQL Schema for สพป.แม่ฮ่องสอน เขต 1 Staffing Dashboard
-- Run this SQL once in your Supabase Project -> SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.report_periods (
  id uuid primary key default gen_random_uuid(),
  buddhist_year integer not null check (buddhist_year >= 2500 and buddhist_year <= 2700),
  month_number integer not null check (month_number >= 1 and month_number <= 12),
  month_label text not null,
  period_note text not null default '',
  source_filename text not null,
  total_schools integer not null default 0,
  total_students integer not null default 0,
  total_classrooms integer not null default 0,
  total_actual_staff integer not null default 0,
  total_j18_calc integer not null default 0,
  total_criteria integer not null default 0,
  net_diff integer not null default 0,
  net_diff_pct numeric(7,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_report_periods_year_month unique (buddhist_year, month_number)
);

create table if not exists public.school_staffing_records (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.report_periods(id) on delete cascade,
  seq_no integer not null,
  is_flagged boolean not null default false,
  school_code text not null,
  school_name text not null,
  location_raw text not null default '',
  subdistrict text not null default '',
  district text not null default '',
  province text not null default '',
  school_size text not null default '',
  school_type text not null default '',
  project_name text not null default '',
  special_feature text not null default '',
  students_count integer not null default 0,
  classrooms_count integer not null default 0,
  actual_director integer not null default 0,
  actual_deputy integer not null default 0,
  actual_teacher integer not null default 0,
  actual_total integer not null default 0,
  j18_paid_director integer not null default 0,
  j18_paid_deputy integer not null default 0,
  j18_paid_teacher integer not null default 0,
  j18_paid_total integer not null default 0,
  j18_calc_director integer not null default 0,
  j18_calc_deputy integer not null default 0,
  j18_calc_teacher integer not null default 0,
  j18_calc_total integer not null default 0,
  criteria_director integer not null default 0,
  criteria_deputy integer not null default 0,
  criteria_teacher integer not null default 0,
  criteria_total integer not null default 0,
  diff_director integer not null default 0,
  diff_deputy integer not null default 0,
  diff_teacher integer not null default 0,
  diff_total integer not null default 0,
  diff_teacher_pct numeric(7,2) not null default 0,
  retire_director integer not null default 0,
  retire_deputy integer not null default 0,
  retire_teacher integer not null default 0,
  retire_total integer not null default 0,
  post_retire_director integer not null default 0,
  post_retire_deputy integer not null default 0,
  post_retire_teacher integer not null default 0,
  post_retire_total integer not null default 0,
  post_retire_pct numeric(7,2) not null default 0,
  secondment_out integer not null default 0,
  secondment_in integer not null default 0,
  royal_decree_teacher integer not null default 0,
  contract_teacher integer not null default 0,
  created_at timestamptz not null default now(),
  constraint uq_period_school_code unique (period_id, school_code)
);

create index if not exists idx_school_records_period_id on public.school_staffing_records(period_id);
create index if not exists idx_school_records_district on public.school_staffing_records(district);
create index if not exists idx_school_records_school_code on public.school_staffing_records(school_code);
create index if not exists idx_report_periods_sort on public.report_periods(buddhist_year desc, month_number desc);

alter table public.report_periods enable row level security;
alter table public.school_staffing_records enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.report_periods to service_role;
grant select, insert, update, delete on table public.school_staffing_records to service_role;
grant usage, select on all sequences in schema public to service_role;

drop policy if exists "Allow read report_periods" on public.report_periods;
drop policy if exists "Allow read school_staffing_records" on public.school_staffing_records;
revoke all on table public.report_periods from anon;
revoke all on table public.school_staffing_records from anon;

create table if not exists public.school_student_breakdowns (
  id uuid primary key default gen_random_uuid(),
  semester text not null default '2569-2',
  district_code text not null default '58010000',
  district_name text not null default '',
  school_code text not null,
  school_name text not null,
  source_filename text not null default '',
  k0_students integer not null default 0,
  k0_rooms integer not null default 0,
  k1_students integer not null default 0,
  k1_rooms integer not null default 0,
  k2_students integer not null default 0,
  k2_rooms integer not null default 0,
  p1_students integer not null default 0,
  p1_rooms integer not null default 0,
  p2_students integer not null default 0,
  p2_rooms integer not null default 0,
  p3_students integer not null default 0,
  p3_rooms integer not null default 0,
  p4_students integer not null default 0,
  p4_rooms integer not null default 0,
  p5_students integer not null default 0,
  p5_rooms integer not null default 0,
  p6_students integer not null default 0,
  p6_rooms integer not null default 0,
  m1_students integer not null default 0,
  m1_rooms integer not null default 0,
  m2_students integer not null default 0,
  m2_rooms integer not null default 0,
  m3_students integer not null default 0,
  m3_rooms integer not null default 0,
  m4_students integer not null default 0,
  m4_rooms integer not null default 0,
  m5_students integer not null default 0,
  m5_rooms integer not null default 0,
  m6_students integer not null default 0,
  m6_rooms integer not null default 0,
  total_male integer not null default 0,
  total_female integer not null default 0,
  total_students integer not null default 0,
  total_rooms integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_student_breakdown_semester_school unique (semester, school_code)
);

create index if not exists idx_student_breakdowns_semester on public.school_student_breakdowns(semester);
create index if not exists idx_student_breakdowns_school_code on public.school_student_breakdowns(school_code);

alter table public.school_student_breakdowns enable row level security;

grant select, insert, update, delete on table public.school_student_breakdowns to service_role;
revoke all on table public.school_student_breakdowns from anon;

create table if not exists public.overall_meeting_states (
  period_id uuid primary key references public.report_periods(id) on delete cascade,
  sim_overrides jsonb not null default '{}'::jsonb,
  ui_settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.overall_meeting_states enable row level security;
grant select, insert, update, delete on table public.overall_meeting_states to service_role;
revoke all on table public.overall_meeting_states from anon;

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  period_id uuid references public.report_periods(id) on delete set null,
  action_type text not null,
  target_scope text not null default 'overall_meeting',
  school_code text not null default '',
  school_name text not null default '',
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_created_at on public.activity_logs(created_at desc);
create index if not exists idx_activity_logs_period_id on public.activity_logs(period_id);
create index if not exists idx_activity_logs_action_type on public.activity_logs(action_type);

alter table public.activity_logs enable row level security;
grant select, insert, update, delete on table public.activity_logs to service_role;
revoke all on table public.activity_logs from anon;

create table if not exists public.workload_report_states (
  id text primary key default 'default',
  schools_data jsonb not null default '{}'::jsonb,
  signoff_meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.workload_report_states enable row level security;
grant select, insert, update, delete on table public.workload_report_states to service_role;
revoke all on table public.workload_report_states from anon;

create table if not exists public.school_position_numbers (
  id text primary key,
  school_code text not null,
  school_name text not null default '',
  unit_type text not null default 'school',
  direct_pay_no text not null default '',
  position_no text not null,
  category text not null default 'teacher',
  position_title text not null default '',
  academic_rank text not null default '',
  status text not null default 'occupied',
  holder_name text not null default '',
  major_subject text not null default '',
  source_period text not null default '',
  note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.school_position_numbers add column if not exists unit_type text not null default 'school';
alter table public.school_position_numbers add column if not exists direct_pay_no text not null default '';
alter table public.school_position_numbers add column if not exists academic_rank text not null default '';
alter table public.school_position_numbers add column if not exists source_period text not null default '';

create index if not exists idx_position_numbers_school_code on public.school_position_numbers(school_code);
create index if not exists idx_position_numbers_category on public.school_position_numbers(category);
create index if not exists idx_position_numbers_direct_pay_no on public.school_position_numbers(direct_pay_no);
create index if not exists idx_position_numbers_position_no on public.school_position_numbers(position_no);
create index if not exists idx_position_numbers_unit_type on public.school_position_numbers(unit_type);

alter table public.school_position_numbers enable row level security;
grant select, insert, update, delete on table public.school_position_numbers to service_role;
revoke all on table public.school_position_numbers from anon;

create table if not exists public.overall_meeting_rounds (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.report_periods(id) on delete cascade,
  round_no integer not null default 1,
  round_title text not null,
  meeting_date text not null default '',
  summary_note text not null default '',
  sim_overrides jsonb not null default '{}'::jsonb,
  ui_settings jsonb not null default '{}'::jsonb,
  transfers jsonb not null default '[]'::jsonb,
  special_areas jsonb not null default '{}'::jsonb,
  totals_summary jsonb not null default '{}'::jsonb,
  is_locked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_overall_meeting_rounds_period_id on public.overall_meeting_rounds(period_id, round_no desc);
create index if not exists idx_overall_meeting_rounds_created_at on public.overall_meeting_rounds(created_at desc);

alter table public.overall_meeting_rounds enable row level security;
grant select, insert, update, delete on table public.overall_meeting_rounds to service_role;
revoke all on table public.overall_meeting_rounds from anon;
`;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function inspectSupabaseConfig() {
  let url = cleanEnvValue(
    process.env.SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL
  );
  url = url.replace(/^(SUPABASE_URL|NEXT_PUBLIC_SUPABASE_URL|VITE_SUPABASE_URL)\s*=\s*/, '').trim();
  url = cleanEnvValue(url).replace(/\/+$/, '');

  const serviceKeyRaw = cleanEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_KEY
  );
  const anonKeyRaw = cleanEnvValue(
    process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY
  );

  let keySource: 'SUPABASE_SERVICE_ROLE_KEY' | 'SUPABASE_ANON_KEY' | 'none' = 'none';
  let key = '';
  if (serviceKeyRaw) {
    keySource = 'SUPABASE_SERVICE_ROLE_KEY';
    key = cleanEnvValue(
      serviceKeyRaw.replace(
        /^(SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_KEY)\s*=\s*/,
        ''
      )
    );
  } else if (anonKeyRaw) {
    keySource = 'SUPABASE_ANON_KEY';
    key = cleanEnvValue(
      anonKeyRaw.replace(
        /^(SUPABASE_ANON_KEY|NEXT_PUBLIC_SUPABASE_ANON_KEY|VITE_SUPABASE_ANON_KEY)\s*=\s*/,
        ''
      )
    );
  }

  let urlValid = false;
  let urlNote = 'ยังไม่ได้ระบุ SUPABASE_URL';
  let urlProjectRef = '';
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.supabase.co')) {
        urlValid = true;
        urlProjectRef = parsed.hostname.split('.')[0] || '';
        urlNote = `รูปแบบ URL ถูกต้อง (Project: ${urlProjectRef})`;
      } else if (parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:') {
        urlNote =
          'ค่าที่ใส่เป็น PostgreSQL Connection String ไม่ใช่ Project URL (ต้องขึ้นต้นด้วย https://...supabase.co)';
      } else {
        urlNote = `URL ต้องเป็น https://<project-ref>.supabase.co (พบ ${parsed.protocol}//${parsed.hostname})`;
      }
    } catch {
      urlNote = 'รูปแบบ SUPABASE_URL ไม่ใช่ URL ที่ถูกต้อง';
    }
  }

  let keyKind = 'none';
  let jwtRef = '';
  let jwtRole = '';
  if (key) {
    if (key.startsWith('eyJ') && key.split('.').length === 3) {
      try {
        const payload = JSON.parse(
          Buffer.from(key.split('.')[1], 'base64url').toString('utf8')
        ) as { role?: string; ref?: string };
        jwtRole = payload.role || 'unknown';
        jwtRef = payload.ref || '';
        keyKind = `jwt (role=${jwtRole})`;
      } catch {
        keyKind = 'jwt (malformed)';
      }
    } else if (key.startsWith('sb_secret_')) {
      keyKind = 'sb_secret';
    } else if (key.startsWith('sb_publishable_')) {
      keyKind = 'sb_publishable (ห้ามใช้คีย์นี้แทน service_role)';
    } else {
      keyKind = `unknown format (length=${key.length})`;
    }
  }

  const refMismatch = Boolean(urlProjectRef && jwtRef && urlProjectRef !== jwtRef);

  return {
    url,
    key,
    urlValid,
    urlNote,
    keySource,
    keyKind,
    jwtRole,
    refMismatch,
    urlProjectRef,
    jwtRef,
  };
}

function getSupabaseClient(): SupabaseClient | null {
  const cfg = inspectSupabaseConfig();
  if (!cfg.url || !cfg.key || !cfg.urlValid) {
    return null;
  }
  return createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function checkSupabaseStatus(): Promise<SupabaseStatus> {
  const cfg = inspectSupabaseConfig();

  if (!cfg.url && !cfg.key) {
    return {
      configured: false,
      tablesReady: false,
      mode: 'preview',
      message:
        'ยังไม่ได้ตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY (กรุณาตั้งค่า Environment Variables ในเซิร์ฟเวอร์หรือ Vercel แล้ว Redeploy)',
      diagnostic: {
        urlValid: false,
        urlNote: cfg.urlNote,
        keySource: cfg.keySource,
        keyKind: cfg.keyKind,
      },
    };
  }

  if (!cfg.urlValid || !cfg.key) {
    return {
      configured: true,
      tablesReady: false,
      mode: 'preview',
      message: !cfg.urlValid
        ? cfg.urlNote
        : 'พบ SUPABASE_URL แล้ว แต่ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY',
      diagnostic: {
        urlValid: cfg.urlValid,
        urlNote: cfg.urlNote,
        keySource: cfg.keySource,
        keyKind: cfg.keyKind,
      },
    };
  }

  if (cfg.refMismatch) {
    return {
      configured: true,
      tablesReady: false,
      mode: 'preview',
      message: 'Project ID ใน SUPABASE_URL ไม่ตรงกับคีย์ กรุณาตรวจสอบว่าทั้งสองค่ามาจากโปรเจกต์เดียวกัน',
      diagnostic: {
        urlValid: cfg.urlValid,
        urlNote: cfg.urlNote,
        keySource: cfg.keySource,
        keyKind: cfg.keyKind,
      },
    };
  }

  const client = getSupabaseClient()!;

  try {
    const { error, status } = await client.from('report_periods').select('id').limit(1);

    if (error) {
      const msg = (error.message || '').toLowerCase();
      const code = (error.code || '').toUpperCase();
      const isMissingTable =
        code === '42P01' ||
        code === 'PGRST205' ||
        msg.includes('does not exist') ||
        msg.includes('schema cache') ||
        msg.includes('could not find the table');

      if (isMissingTable) {
        return {
          configured: true,
          tablesReady: false,
          mode: 'preview',
          message:
            'เชื่อมต่อ Supabase แล้ว แต่ยังไม่พบตารางข้อมูล กรุณารันคำสั่ง SQL ในไฟล์ supabase/schema.sql',
          diagnostic: {
            urlValid: cfg.urlValid,
            urlNote: cfg.urlNote,
            keySource: cfg.keySource,
            keyKind: cfg.keyKind,
            httpStatus: status,
            errorCode: error.code,
            errorDetail: error.message,
          },
        };
      }

      if (
        status === 401 ||
        status === 403 ||
        code === '42501' ||
        msg.includes('jwt') ||
        msg.includes('api key')
      ) {
        const isPublishableOrAnon =
          cfg.jwtRole === 'anon' || cfg.keyKind.startsWith('sb_publishable');
        const isMissingGrant =
          !isPublishableOrAnon && (code === '42501' || msg.includes('permission denied'));

        const customMessage = isPublishableOrAnon
          ? `คีย์ที่ใส่เป็น anon/publishable key ไม่ใช่ service_role/secret key: ${error.message}`
          : isMissingGrant
            ? 'คีย์ sb_secret_ ถูกต้องแล้ว แต่ยังไม่มีสิทธิ์ GRANT บนตารางข้อมูล กรุณารันคำสั่ง SQL ล่าสุดในหน้าต่างตั้งค่า Supabase (เพิ่มสิทธิ์ GRANT ให้ service_role)'
            : `พบตัวแปร Supabase แล้ว แต่คีย์เชื่อมต่อไม่ถูกต้องหรือไม่มีสิทธิ์เข้าถึง: ${error.message}`;

        return {
          configured: true,
          tablesReady: false,
          mode: 'preview',
          message: customMessage,
          diagnostic: {
            urlValid: cfg.urlValid,
            urlNote: cfg.urlNote,
            keySource: cfg.keySource,
            keyKind: cfg.keyKind,
            httpStatus: status,
            errorCode: error.code,
            errorDetail: error.message,
          },
        };
      }

      return {
        configured: true,
        tablesReady: false,
        mode: 'preview',
        message: `ไม่สามารถติดต่อฐานข้อมูล Supabase ได้ (${error.code || status || 'ERROR'}: ${error.message})`,
        diagnostic: {
          urlValid: cfg.urlValid,
          urlNote: cfg.urlNote,
          keySource: cfg.keySource,
          keyKind: cfg.keyKind,
          httpStatus: status,
          errorCode: error.code,
          errorDetail: error.message,
        },
      };
    }

    const [bdRes, overallStateRes, meetingRoundsRes, logRes, workloadRes, posColsRes] =
      await Promise.all([
        client.from('school_student_breakdowns').select('id').limit(1),
        client.from('overall_meeting_states').select('period_id').limit(1),
        client.from('overall_meeting_rounds').select('id').limit(1),
        client.from('activity_logs').select('id').limit(1),
        client.from('workload_report_states').select('id').limit(1),
        client
          .from('school_position_numbers')
          .select('id, direct_pay_no, unit_type, academic_rank, source_period')
          .limit(1),
      ]);

    let positionNumbersTableReady = !posColsRes.error;
    const positionNumbersColumnsReady = !posColsRes.error;
    if (posColsRes.error && isMissingColumnError(posColsRes.error)) {
      const basicPosRes = await client.from('school_position_numbers').select('id').limit(1);
      positionNumbersTableReady = !basicPosRes.error;
    }

    return {
      configured: true,
      tablesReady: true,
      studentBreakdownReady: !bdRes.error,
      overallStateReady: !overallStateRes.error,
      meetingRoundsReady: !meetingRoundsRes.error,
      activityLogReady: !logRes.error,
      workloadStateReady: !workloadRes.error,
      positionNumbersReady: (positionNumbersTableReady && positionNumbersColumnsReady) || !workloadRes.error,
      positionNumbersTableReady,
      positionNumbersColumnsReady,
      mode: 'supabase',
      message: 'เชื่อมต่อฐานข้อมูล Supabase พร้อมใช้งาน',
      diagnostic: {
        urlValid: cfg.urlValid,
        urlNote: cfg.urlNote,
        keySource: cfg.keySource,
        keyKind: cfg.keyKind,
      },
    };
  } catch (err) {
    return {
      configured: true,
      tablesReady: false,
      mode: 'preview',
      message: safeErrorMessage(err, 'ไม่สามารถเชื่อมต่อไปยังฐานข้อมูล Supabase ได้'),
      diagnostic: {
        urlValid: cfg.urlValid,
        urlNote: cfg.urlNote,
        keySource: cfg.keySource,
        keyKind: cfg.keyKind,
      },
    };
  }
}

function sanitizeInt(value: unknown, min = -100000, max = 1000000): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeFloat(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Number(Math.max(-10000, Math.min(10000, n)).toFixed(2));
}

function sanitizeText(value: unknown, maxLen = 250): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function sanitizeRecords(rawRecords: unknown[]): SchoolStaffingRecord[] {
  return rawRecords.map((item, idx) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      seq_no: sanitizeInt(r.seq_no, 1, 100000) || idx + 1,
      is_flagged: Boolean(r.is_flagged),
      school_code: sanitizeText(r.school_code, 32),
      school_name: sanitizeText(r.school_name, 200),
      location_raw: sanitizeText(r.location_raw, 200),
      subdistrict: sanitizeText(r.subdistrict, 100),
      district: sanitizeText(r.district, 100),
      province: sanitizeText(r.province, 100),
      school_size: sanitizeText(r.school_size, 64),
      school_type: sanitizeText(r.school_type, 64),
      project_name: sanitizeText(r.project_name, 250),
      special_feature: sanitizeText(r.special_feature, 120),

      students_count: sanitizeInt(r.students_count, 0),
      classrooms_count: sanitizeInt(r.classrooms_count, 0),

      actual_director: sanitizeInt(r.actual_director, 0),
      actual_deputy: sanitizeInt(r.actual_deputy, 0),
      actual_teacher: sanitizeInt(r.actual_teacher, 0),
      actual_total: sanitizeInt(r.actual_total, 0),

      j18_paid_director: sanitizeInt(r.j18_paid_director, 0),
      j18_paid_deputy: sanitizeInt(r.j18_paid_deputy, 0),
      j18_paid_teacher: sanitizeInt(r.j18_paid_teacher, 0),
      j18_paid_total: sanitizeInt(r.j18_paid_total, 0),

      j18_calc_director: sanitizeInt(r.j18_calc_director, 0),
      j18_calc_deputy: sanitizeInt(r.j18_calc_deputy, 0),
      j18_calc_teacher: sanitizeInt(r.j18_calc_teacher, 0),
      j18_calc_total: sanitizeInt(r.j18_calc_total, 0),

      criteria_director: sanitizeInt(r.criteria_director, 0),
      criteria_deputy: sanitizeInt(r.criteria_deputy, 0),
      criteria_teacher: sanitizeInt(r.criteria_teacher, 0),
      criteria_total: sanitizeInt(r.criteria_total, 0),

      diff_director: sanitizeInt(r.diff_director),
      diff_deputy: sanitizeInt(r.diff_deputy),
      diff_teacher: sanitizeInt(r.diff_teacher),
      diff_total: sanitizeInt(r.diff_total),
      diff_teacher_pct: sanitizeFloat(r.diff_teacher_pct),

      retire_director: sanitizeInt(r.retire_director, 0),
      retire_deputy: sanitizeInt(r.retire_deputy, 0),
      retire_teacher: sanitizeInt(r.retire_teacher, 0),
      retire_total: sanitizeInt(r.retire_total, 0),

      post_retire_director: sanitizeInt(r.post_retire_director),
      post_retire_deputy: sanitizeInt(r.post_retire_deputy),
      post_retire_teacher: sanitizeInt(r.post_retire_teacher),
      post_retire_total: sanitizeInt(r.post_retire_total),
      post_retire_pct: sanitizeFloat(r.post_retire_pct),

      secondment_out: sanitizeInt(r.secondment_out, 0),
      secondment_in: sanitizeInt(r.secondment_in, 0),
      royal_decree_teacher: sanitizeInt(r.royal_decree_teacher, 0),
      contract_teacher: sanitizeInt(r.contract_teacher, 0),
    };
  });
}

function sanitizeStudentBreakdowns(
  rawRecords: unknown[],
  semester: string,
  sourceFilename: string
) {
  return rawRecords.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      semester,
      district_code: sanitizeText(r.district_code, 32) || '58010000',
      district_name: sanitizeText(r.district_name, 150) || 'สพป.แม่ฮ่องสอน เขต 1',
      school_code: sanitizeText(r.school_code, 32),
      school_name: sanitizeText(r.school_name, 200),
      source_filename: sourceFilename,

      k0_students: sanitizeInt(r.k0_students, 0),
      k0_rooms: sanitizeInt(r.k0_rooms, 0),
      k1_students: sanitizeInt(r.k1_students, 0),
      k1_rooms: sanitizeInt(r.k1_rooms, 0),
      k2_students: sanitizeInt(r.k2_students, 0),
      k2_rooms: sanitizeInt(r.k2_rooms, 0),

      p1_students: sanitizeInt(r.p1_students, 0),
      p1_rooms: sanitizeInt(r.p1_rooms, 0),
      p2_students: sanitizeInt(r.p2_students, 0),
      p2_rooms: sanitizeInt(r.p2_rooms, 0),
      p3_students: sanitizeInt(r.p3_students, 0),
      p3_rooms: sanitizeInt(r.p3_rooms, 0),
      p4_students: sanitizeInt(r.p4_students, 0),
      p4_rooms: sanitizeInt(r.p4_rooms, 0),
      p5_students: sanitizeInt(r.p5_students, 0),
      p5_rooms: sanitizeInt(r.p5_rooms, 0),
      p6_students: sanitizeInt(r.p6_students, 0),
      p6_rooms: sanitizeInt(r.p6_rooms, 0),

      m1_students: sanitizeInt(r.m1_students, 0),
      m1_rooms: sanitizeInt(r.m1_rooms, 0),
      m2_students: sanitizeInt(r.m2_students, 0),
      m2_rooms: sanitizeInt(r.m2_rooms, 0),
      m3_students: sanitizeInt(r.m3_students, 0),
      m3_rooms: sanitizeInt(r.m3_rooms, 0),
      m4_students: sanitizeInt(r.m4_students, 0),
      m4_rooms: sanitizeInt(r.m4_rooms, 0),
      m5_students: sanitizeInt(r.m5_students, 0),
      m5_rooms: sanitizeInt(r.m5_rooms, 0),
      m6_students: sanitizeInt(r.m6_students, 0),
      m6_rooms: sanitizeInt(r.m6_rooms, 0),

      total_male: sanitizeInt(r.total_male, 0),
      total_female: sanitizeInt(r.total_female, 0),
      total_students: sanitizeInt(r.total_students, 0),
      total_rooms: sanitizeInt(r.total_rooms, 0),
      updated_at: new Date().toISOString(),
    };
  });
}

const SIM_OVERRIDE_FIELDS = [
  'actual_director',
  'actual_deputy',
  'actual_teacher',
  'vacant_teacher',
  'criteria_teacher',
  'royal_decree_teacher',
  'contract_teacher',
  'support_criteria',
] as const;

function sanitizeSimOverrides(raw: unknown): Record<string, Record<string, number>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, Record<string, number>> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 1000);
  for (const [rawCode, val] of entries) {
    const schoolCode = sanitizeText(rawCode, 32);
    if (!schoolCode || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    const obj = val as Record<string, unknown>;
    const cleaned: Record<string, number> = {};
    for (const field of SIM_OVERRIDE_FIELDS) {
      if (obj[field] !== undefined && obj[field] !== null && obj[field] !== '') {
        const num = Number(obj[field]);
        if (Number.isFinite(num)) {
          cleaned[field] = Math.max(0, Math.min(10000, Math.round(num)));
        }
      }
    }
    if (Object.keys(cleaned).length > 0) {
      result[schoolCode] = cleaned;
    }
  }
  return result;
}

function sanitizeUiSettings(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const s = raw as Record<string, unknown>;
  const colWidths: Record<string, number> = {};
  if (s.colWidths && typeof s.colWidths === 'object' && !Array.isArray(s.colWidths)) {
    for (const [k, v] of Object.entries(s.colWidths as Record<string, unknown>).slice(0, 40)) {
      const key = sanitizeText(k, 32);
      const num = Number(v);
      if (key && Number.isFinite(num)) {
        colWidths[key] = Math.max(44, Math.min(600, Math.round(num)));
      }
    }
  }
  const density = s.density === 'compact' || s.density === 'wide' ? s.density : 'normal';
  const borderRaw = Number(s.borderThickness);
  const borderThickness =
    borderRaw === 0 || borderRaw === 1 || borderRaw === 2 || borderRaw === 3 ? borderRaw : 1;
  const allowedZebraColors = new Set([
    'slate',
    'blue',
    'emerald',
    'amber',
    'orange',
    'rose',
    'violet',
  ]);
  const rawZebraColor = typeof s.zebraColor === 'string' ? s.zebraColor.trim() : '';
  const zebraColor = allowedZebraColors.has(rawZebraColor) ? rawZebraColor : 'slate';

  const allowedSortFields = new Set([
    'seqNo',
    'schoolName',
    'district',
    'studentsCount',
    'classroomsCount',
    'actualDirector',
    'actualDeputy',
    'adminActual',
    'criteriaAdmin',
    'diffAdmin',
    'actualTeacher',
    'vacantTeacher',
    'j18PaidTeacher',
    'criteriaTeacher',
    'diffTeacher',
    'diffTeacherPct',
    'royalDecreeTeacher',
    'contractTeacher',
    'supplementTotal',
    'supportCriteria',
    'diffSupport',
    'realityTotal',
    'realityTeacherPct',
    'specialArea',
    'note',
  ]);
  const sortRules: Array<{ field: string; dir: 'asc' | 'desc' }> = [];
  if (Array.isArray(s.sortRules)) {
    const seen = new Set<string>();
    for (const item of s.sortRules.slice(0, 6)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      const field = typeof obj.field === 'string' ? obj.field.trim() : '';
      if (!allowedSortFields.has(field) || seen.has(field)) continue;
      seen.add(field);
      const dir = obj.dir === 'desc' ? 'desc' : 'asc';
      sortRules.push({ field, dir });
    }
  }

  const allowedTransferPositions = new Set([
    'vacant_teacher',
    'vacant_director',
    'vacant_deputy',
    'actual_teacher',
    'royal_decree_teacher',
    'contract_teacher',
    'actual_deputy',
    'actual_director',
  ]);
  const allowedTransferScopes = new Set([
    'internal',
    'inbound_external',
    'outbound_external',
  ]);
  const transfers: Array<{
    id: string;
    transferScope: 'internal' | 'inbound_external' | 'outbound_external';
    externalDistrictName?: string;
    fromSchoolCode: string;
    fromSchoolName: string;
    toSchoolCode: string;
    toSchoolName: string;
    positionType: string;
    quantity: number;
    positionNumbers?: string[];
    directPayNumbers?: string[];
    movedPositionIds?: string[];
    note: string;
    createdAt: string;
  }> = [];
  if (Array.isArray(s.transfers)) {
    for (const item of s.transfers.slice(0, 300)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      const id = sanitizeText(obj.id, 64);
      const rawScope = typeof obj.transferScope === 'string' ? obj.transferScope.trim() : 'internal';
      const transferScope = (
        allowedTransferScopes.has(rawScope) ? rawScope : 'internal'
      ) as 'internal' | 'inbound_external' | 'outbound_external';
      const externalDistrictName = sanitizeText(obj.externalDistrictName, 160);
      const fromSchoolCode = sanitizeText(obj.fromSchoolCode, 32);
      const fromSchoolName = sanitizeText(obj.fromSchoolName, 160);
      const toSchoolCode = sanitizeText(obj.toSchoolCode, 32);
      const toSchoolName = sanitizeText(obj.toSchoolName, 160);
      const positionType = typeof obj.positionType === 'string' ? obj.positionType.trim() : '';
      const qtyRaw = Number(obj.quantity);
      const quantity = Number.isFinite(qtyRaw) ? Math.max(1, Math.min(100, Math.round(qtyRaw))) : 0;
      const positionNumbers = Array.isArray(obj.positionNumbers)
        ? obj.positionNumbers
            .map((p) => sanitizeText(p, 64))
            .filter(Boolean)
            .slice(0, 100)
        : [];
      const directPayNumbers = Array.isArray(obj.directPayNumbers)
        ? obj.directPayNumbers
            .map((p) => sanitizeText(p, 32))
            .filter(Boolean)
            .slice(0, 100)
        : [];
      const movedPositionIds = Array.isArray(obj.movedPositionIds)
        ? obj.movedPositionIds
            .map((p) => sanitizeText(p, 64))
            .filter(Boolean)
            .slice(0, 100)
        : [];
      const note = sanitizeText(obj.note, 500);
      const createdAt = sanitizeText(obj.createdAt, 64) || new Date().toISOString();
      if (
        !id ||
        !fromSchoolCode ||
        !toSchoolCode ||
        (transferScope === 'internal' && fromSchoolCode === toSchoolCode) ||
        !allowedTransferPositions.has(positionType) ||
        quantity <= 0
      ) {
        continue;
      }
      transfers.push({
        id,
        transferScope,
        ...(externalDistrictName ? { externalDistrictName } : {}),
        fromSchoolCode,
        fromSchoolName: fromSchoolName || fromSchoolCode,
        toSchoolCode,
        toSchoolName: toSchoolName || toSchoolCode,
        positionType,
        quantity,
        ...(positionNumbers.length > 0 ? { positionNumbers } : {}),
        ...(directPayNumbers.length > 0 ? { directPayNumbers } : {}),
        ...(movedPositionIds.length > 0 ? { movedPositionIds } : {}),
        note,
        createdAt,
      });
    }
  }

  const schoolNotes: Record<string, string> = {};
  if (s.schoolNotes && typeof s.schoolNotes === 'object' && !Array.isArray(s.schoolNotes)) {
    for (const [k, v] of Object.entries(s.schoolNotes as Record<string, unknown>).slice(0, 500)) {
      const code = sanitizeText(k, 32);
      const text = sanitizeText(v, 500);
      if (code && text) {
        schoolNotes[code] = text;
      }
    }
  }

  const specialAreas: Record<string, string[]> = {};
  if (s.specialAreas && typeof s.specialAreas === 'object' && !Array.isArray(s.specialAreas)) {
    for (const [k, v] of Object.entries(s.specialAreas as Record<string, unknown>).slice(0, 500)) {
      const code = sanitizeText(k, 32);
      if (!code || !Array.isArray(v)) continue;
      const items = v
        .map((item) => sanitizeText(item, 240))
        .filter(Boolean)
        .slice(0, 30);
      if (items.length > 0) {
        specialAreas[code] = items;
      }
    }
  }

  return {
    fontSizePx:
      typeof s.fontSizePx === 'number' && Number.isFinite(s.fontSizePx)
        ? Math.max(10, Math.min(24, Math.round(s.fontSizePx)))
        : 13,
    tableZoom:
      typeof s.tableZoom === 'number' && Number.isFinite(s.tableZoom)
        ? Math.max(50, Math.min(160, Math.round(s.tableZoom)))
        : 100,
    borderThickness,
    density,
    zebraStripes: s.zebraStripes !== undefined ? Boolean(s.zebraStripes) : true,
    zebraColor,
    sortRules: sortRules.length > 0 ? sortRules : [{ field: 'seqNo', dir: 'asc' }],
    includeSection73: Boolean(s.includeSection73),
    applySection73Criteria: Boolean(s.applySection73Criteria),
    showSpecialAreaCol: Boolean(s.showSpecialAreaCol),
    showPctJ18Col: Boolean(s.showPctJ18Col),
    showPctRealityCol: Boolean(s.showPctRealityCol),
    colWidths,
    transfers,
    schoolNotes,
    specialAreas,
  };
}

interface SanitizedPositionNumberItem {
  id: string;
  schoolCode: string;
  schoolName: string;
  unitType: 'school' | 'district_office';
  directPayNo: string;
  positionNo: string;
  category:
    | 'director'
    | 'deputy'
    | 'teacher'
    | 'royal_decree'
    | 'contract'
    | 'support'
    | 'district_admin'
    | 'supervisor'
    | 'other';
  positionTitle: string;
  academicRank: string;
  status: 'occupied' | 'vacant';
  holderName: string;
  majorSubject: string;
  sourcePeriod: string;
  note: string;
  updatedAt: string;
}

const ALLOWED_POSITION_CATEGORIES = new Set([
  'director',
  'deputy',
  'teacher',
  'royal_decree',
  'contract',
  'support',
  'district_admin',
  'supervisor',
  'other',
]);

function sanitizePositionNumbers(
  raw: unknown,
  options?: { privacyStrip?: boolean; defaultSourcePeriod?: string }
): SanitizedPositionNumberItem[] {
  if (!Array.isArray(raw)) return [];
  const items: SanitizedPositionNumberItem[] = [];
  const seenIds = new Set<string>();
  const privacyStrip = Boolean(options?.privacyStrip);
  const defaultPeriod = sanitizeText(options?.defaultSourcePeriod, 120);

  for (const entry of raw.slice(0, 5000)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const schoolCode = sanitizeText(obj.schoolCode ?? obj.school_code, 32);
    const schoolName = sanitizeText(obj.schoolName ?? obj.school_name, 200);
    const unitTypeRaw = sanitizeText(obj.unitType ?? obj.unit_type, 32);
    const unitType: 'school' | 'district_office' =
      unitTypeRaw === 'district_office' ||
      schoolCode === '1058010000' ||
      schoolName.includes('สำนักงานเขตพื้นที่')
        ? 'district_office'
        : 'school';
    const directPayNo = sanitizeText(obj.directPayNo ?? obj.direct_pay_no, 32);
    const positionNo = sanitizeText(obj.positionNo ?? obj.position_no, 80);
    let id =
      sanitizeText(obj.id, 64) ||
      (directPayNo ? `pay-${directPayNo}` : schoolCode && positionNo ? `pos-${schoolCode}-${positionNo}` : '');
    if (!sanitizeText(obj.id, 64) && !directPayNo && id && seenIds.has(id)) {
      let occ = 2;
      while (seenIds.has(`${id}-${occ}`.slice(0, 64))) {
        occ += 1;
      }
      id = `${id}-${occ}`.slice(0, 64);
    }
    const catRaw = sanitizeText(obj.category, 32);
    const category = ALLOWED_POSITION_CATEGORIES.has(catRaw)
      ? (catRaw as SanitizedPositionNumberItem['category'])
      : 'teacher';
    const positionTitle = sanitizeText(obj.positionTitle ?? obj.position_title, 160);
    const academicRank = sanitizeText(obj.academicRank ?? obj.academic_rank, 120);
    const statusRaw = sanitizeText(obj.status, 16);
    const status: 'occupied' | 'vacant' = statusRaw === 'vacant' ? 'vacant' : 'occupied';
    // Strict PDPA enforcement: never store individual names in position number registry
    const holderName = '';
    const majorSubject = privacyStrip
      ? ''
      : sanitizeText(obj.majorSubject ?? obj.major_subject, 120);
    const sourcePeriod =
      sanitizeText(obj.sourcePeriod ?? obj.source_period, 120) || defaultPeriod;
    const note = privacyStrip ? '' : sanitizeText(obj.note, 500);
    const updatedAt = sanitizeText(obj.updatedAt ?? obj.updated_at, 64) || new Date().toISOString();

    if (!id || !schoolCode || !positionNo || seenIds.has(id)) continue;
    seenIds.add(id);

    items.push({
      id,
      schoolCode,
      schoolName: schoolName || schoolCode,
      unitType,
      directPayNo,
      positionNo,
      category,
      positionTitle,
      academicRank,
      status,
      holderName,
      majorSubject,
      sourcePeriod,
      note,
      updatedAt,
    });
  }

  return items;
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = (err.code || '').toUpperCase();
  const msg = (err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table')
  );
}

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = (err.code || '').toUpperCase();
  const msg = (err.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    (msg.includes('column') && (msg.includes('does not exist') || msg.includes('schema cache')))
  );
}

async function fetchAllPositionTableRows(client: SupabaseClient): Promise<SanitizedPositionNumberItem[]> {
  const collected: unknown[] = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 10000; offset += pageSize) {
    const { data, error } = await client
      .from('school_position_numbers')
      .select('*')
      .order('school_code', { ascending: true })
      .order('category', { ascending: true })
      .order('position_no', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    collected.push(...rows);
    if (rows.length < pageSize) break;
  }
  return sanitizePositionNumbers(collected);
}

async function fetchAllPositionTableIds(client: SupabaseClient): Promise<string[]> {
  const ids: string[] = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 10000; offset += pageSize) {
    const { data, error } = await client
      .from('school_position_numbers')
      .select('id')
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    for (const r of rows) {
      const id = String((r as Record<string, unknown>).id ?? '');
      if (id) ids.push(id);
    }
    if (rows.length < pageSize) break;
  }
  return ids;
}

async function writePositionItemsToTable(
  client: SupabaseClient,
  items: SanitizedPositionNumberItem[],
  updatedAt: string
): Promise<void> {
  const existingIds = await fetchAllPositionTableIds(client);
  const nextIds = new Set(items.map((x) => x.id));
  const idsToDelete = existingIds.filter((id) => !nextIds.has(id));

  for (let i = 0; i < idsToDelete.length; i += 200) {
    const chunk = idsToDelete.slice(i, i + 200);
    const { error: delErr } = await client
      .from('school_position_numbers')
      .delete()
      .in('id', chunk);
    if (delErr) throw new Error(delErr.message);
  }

  const rowsToUpsert = items.map((x) => ({
    id: x.id,
    school_code: x.schoolCode,
    school_name: x.schoolName,
    unit_type: x.unitType,
    direct_pay_no: x.directPayNo,
    position_no: x.positionNo,
    category: x.category,
    position_title: x.positionTitle,
    academic_rank: x.academicRank,
    status: x.status,
    holder_name: x.holderName,
    major_subject: x.majorSubject,
    source_period: x.sourcePeriod,
    note: x.note,
    updated_at: x.updatedAt || updatedAt,
  }));

  for (let i = 0; i < rowsToUpsert.length; i += 500) {
    const chunk = rowsToUpsert.slice(i, i + 500);
    const { error: upErr } = await client
      .from('school_position_numbers')
      .upsert(chunk, { onConflict: 'id' });
    if (upErr) throw new Error(upErr.message);
  }
}

async function readPositionItemsFromWorkloadState(
  client: SupabaseClient
): Promise<{ items: SanitizedPositionNumberItem[]; updatedAt: string | null }> {
  const fallbackRes = await client
    .from('workload_report_states')
    .select('schools_data, updated_at')
    .eq('id', 'position_numbers')
    .maybeSingle();

  if (fallbackRes.error) {
    throw new Error(fallbackRes.error.message);
  }

  const rawObj =
    fallbackRes.data?.schools_data &&
    typeof fallbackRes.data.schools_data === 'object' &&
    !Array.isArray(fallbackRes.data.schools_data)
      ? (fallbackRes.data.schools_data as Record<string, unknown>)
      : {};
  return {
    items: sanitizePositionNumbers(rawObj.items),
    updatedAt: fallbackRes.data?.updated_at ?? null,
  };
}

async function savePositionItemsToSupabase(
  client: SupabaseClient,
  status: SupabaseStatus,
  items: SanitizedPositionNumberItem[],
  updatedAt: string
): Promise<{ storage: 'table' | 'workload_state'; schemaUpgradeNeeded: boolean }> {
  if (status.positionNumbersTableReady && status.positionNumbersColumnsReady) {
    await writePositionItemsToTable(client, items, updatedAt);
    return { storage: 'table', schemaUpgradeNeeded: false };
  }

  if (!status.workloadStateReady) {
    throw new Error('ยังไม่ได้สร้างตารางสำหรับจัดเก็บเลขที่ตำแหน่งใน Supabase');
  }

  const { error: fallbackErr } = await client.from('workload_report_states').upsert(
    {
      id: 'position_numbers',
      schools_data: { items },
      signoff_meta: { count: items.length },
      updated_at: updatedAt,
    },
    { onConflict: 'id' }
  );
  if (fallbackErr) throw new Error(fallbackErr.message);

  return {
    storage: 'workload_state',
    schemaUpgradeNeeded: Boolean(status.positionNumbersTableReady && !status.positionNumbersColumnsReady),
  };
}

function safeErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    console.error(`[API Error] ${fallback}:`, err.message);
  } else if (err) {
    console.error(`[API Error] ${fallback}:`, String(err));
  }
  return fallback;
}

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') return value.slice(0, 2000);
  if (Array.isArray(value)) {
    return value.slice(0, 500).map((item) => sanitizeJsonValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 500);
    for (const [k, v] of entries) {
      if (FORBIDDEN_JSON_KEYS.has(k)) continue;
      if (k.length > 128) continue;
      out[k] = sanitizeJsonValue(v, depth + 1);
    }
    return out;
  }
  return null;
}

function sanitizeLogDetails(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  try {
    const cleaned = sanitizeJsonValue(raw, 0);
    if (!cleaned || typeof cleaned !== 'object' || Array.isArray(cleaned)) return {};
    const serialized = JSON.stringify(cleaned);
    if (serialized.length > 16000) {
      return { note: 'รายละเอียดถูกย่อเนื่องจากขนาดข้อมูล' };
    }
    return cleaned as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function writeActivityLog(
  client: SupabaseClient,
  entry: {
    period_id?: string | null;
    action_type: string;
    target_scope?: string;
    school_code?: string;
    school_name?: string;
    summary: string;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    const periodId =
      entry.period_id && UUID_REGEX.test(entry.period_id) ? entry.period_id : null;
    await client.from('activity_logs').insert({
      period_id: periodId,
      action_type: sanitizeText(entry.action_type, 64) || 'event',
      target_scope: sanitizeText(entry.target_scope, 64) || 'system',
      school_code: sanitizeText(entry.school_code, 32),
      school_name: sanitizeText(entry.school_name, 200),
      summary: sanitizeText(entry.summary, 500) || 'บันทึกกิจกรรม',
      details: sanitizeLogDetails(entry.details),
    });
  } catch {
    // Non-blocking if activity_logs table has not been created yet
  }
}

function verifySameOrigin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const rawHost = req.headers['x-forwarded-host'] || req.headers.host;
  const host = rawHost ? String(rawHost).split(',')[0].trim() : '';
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        res.status(403).json({ error: 'ไม่อนุญาตให้ส่งคำขอข้ามโดเมน' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'รูปแบบ Origin ไม่ถูกต้อง' });
      return;
    }
  }
  next();
}

const SESSION_SECRET_KEY = (() => {
  const envSecret = process.env.AUTH_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return crypto.randomBytes(32);
})();

const STAFF_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_MAX_ATTEMPTS = 12;
const authAttemptsByIp = new Map<string, number[]>();
let inMemoryClaimedPasscodeHash: string | null = null;

function getClientIpKey(req: express.Request): string {
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff || req.ip || 'unknown';
  return String(raw).split(',')[0].trim() || 'unknown';
}

function checkAuthRateLimit(req: express.Request): { allowed: boolean; retryAfterSec?: number } {
  const key = getClientIpKey(req);
  const now = Date.now();
  const prev = (authAttemptsByIp.get(key) ?? []).filter((ts) => now - ts < AUTH_RATE_WINDOW_MS);
  if (prev.length >= AUTH_RATE_MAX_ATTEMPTS) {
    const oldest = prev[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((AUTH_RATE_WINDOW_MS - (now - oldest)) / 1000));
    authAttemptsByIp.set(key, prev);
    return { allowed: false, retryAfterSec };
  }
  prev.push(now);
  authAttemptsByIp.set(key, prev);
  return { allowed: true };
}

function hashPasscodeScrypt(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPasscodeScrypt(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const expected = Buffer.from(hexDigest, 'hex');
    const actual = crypto.scryptSync(passcode, salt, 64);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(candidate: string, configured: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

function signStaffToken(): { token: string; expiresAt: number } {
  const iat = Date.now();
  const exp = iat + STAFF_TOKEN_TTL_MS;
  const payloadB64 = Buffer.from(JSON.stringify({ role: 'staff', iat, exp }), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', SESSION_SECRET_KEY)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sigB64}`, expiresAt: exp };
}

function verifyStaffToken(authHeader: string | undefined): { valid: boolean; expiresAt?: number } {
  if (!authHeader || typeof authHeader !== 'string') return { valid: false };
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
  if (!match) return { valid: false };
  const token = match[1];
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return { valid: false };
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);

  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET_KEY)
      .update(payloadB64)
      .digest();
    const actualSig = Buffer.from(sigB64, 'base64url');
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return { valid: false };
    }
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (payload.role !== 'staff' || typeof payload.exp !== 'number' || payload.exp <= Date.now()) {
      return { valid: false };
    }
    return { valid: true, expiresAt: payload.exp };
  } catch {
    return { valid: false };
  }
}

async function resolveStaffAuthConfig(): Promise<{
  mode: 'passcode_env' | 'claimed' | 'unclaimed';
  claimedHash: string | null;
}> {
  const envPass = process.env.STAFF_ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    return { mode: 'passcode_env', claimedHash: null };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('workload_report_states')
        .select('schools_data')
        .eq('id', 'staff_auth_config')
        .maybeSingle();
      if (!error && data?.schools_data && typeof data.schools_data === 'object') {
        const hash = (data.schools_data as Record<string, unknown>).passcodeHash;
        if (typeof hash === 'string' && hash.startsWith('scrypt:')) {
          inMemoryClaimedPasscodeHash = hash;
          return { mode: 'claimed', claimedHash: hash };
        }
      }
    } catch {
      // fallback to memory cache
    }
  }

  if (inMemoryClaimedPasscodeHash) {
    return { mode: 'claimed', claimedHash: inMemoryClaimedPasscodeHash };
  }
  return { mode: 'unclaimed', claimedHash: null };
}

async function saveClaimedStaffHash(hash: string): Promise<void> {
  inMemoryClaimedPasscodeHash = hash;
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.from('workload_report_states').upsert(
      {
        id: 'staff_auth_config',
        schools_data: { passcodeHash: hash, claimedAt: new Date().toISOString() },
        signoff_meta: { version: 1 },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-fatal if workload_report_states table not created yet
  }
}

function requireStaffAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const verified = verifyStaffToken(req.headers.authorization);
  if (!verified.valid) {
    res.status(401).json({
      error: 'กรุณาปลดล็อกโหมดเจ้าหน้าที่ก่อนแก้ไข นำเข้า หรือลบข้อมูล',
      authRequired: true,
    });
    return;
  }
  next();
}

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use('/api', verifySameOrigin);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/auth/status', async (req, res) => {
    try {
      const cfg = await resolveStaffAuthConfig();
      const verified = verifyStaffToken(req.headers.authorization);
      res.json({
        mode: cfg.mode,
        authenticated: verified.valid,
        expiresAt: verified.expiresAt ?? null,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถตรวจสอบสถานะสิทธิ์ได้'),
      });
    }
  });

  app.post('/api/auth/setup', async (req, res) => {
    try {
      const rate = checkAuthRateLimit(req);
      if (!rate.allowed) {
        res.status(429).json({
          error: `พยายามส่งคำขอมากเกินไป กรุณารอ ${rate.retryAfterSec ?? 60} วินาที`,
        });
        return;
      }
      const cfg = await resolveStaffAuthConfig();
      if (cfg.mode !== 'unclaimed') {
        res.status(409).json({
          error: 'ระบบมีการตั้งค่ารหัสผ่านเจ้าหน้าที่ไว้แล้ว กรุณาใช้เมนูเข้าสู่ระบบ',
        });
        return;
      }
      const body = (req.body ?? {}) as Record<string, unknown>;
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (passcode.length < 6 || passcode.length > 128) {
        res.status(400).json({ error: 'รหัสผ่านเจ้าหน้าที่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
        return;
      }
      const hash = hashPasscodeScrypt(passcode);
      await saveClaimedStaffHash(hash);
      const signed = signStaffToken();
      res.status(201).json({
        ok: true,
        mode: 'claimed',
        authenticated: true,
        token: signed.token,
        expiresAt: signed.expiresAt,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ตั้งค่ารหัสผ่านเจ้าหน้าที่ไม่สำเร็จ'),
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const rate = checkAuthRateLimit(req);
      if (!rate.allowed) {
        res.status(429).json({
          error: `ลองรหัสผ่านผิดหลายครั้ง กรุณารอ ${rate.retryAfterSec ?? 60} วินาที`,
        });
        return;
      }
      const cfg = await resolveStaffAuthConfig();
      if (cfg.mode === 'unclaimed') {
        res.status(400).json({
          error: 'ยังไม่ได้ตั้งค่ารหัสผ่านเจ้าหน้าที่ครั้งแรก',
          needsSetup: true,
        });
        return;
      }
      const body = (req.body ?? {}) as Record<string, unknown>;
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!passcode) {
        res.status(400).json({ error: 'กรุณากรอกรหัสผ่านเจ้าหน้าที่' });
        return;
      }
      const envPass = process.env.STAFF_ADMIN_PASSCODE?.trim();
      const valid =
        cfg.mode === 'passcode_env' && envPass
          ? verifyEnvPasscode(passcode, envPass)
          : cfg.claimedHash
            ? verifyPasscodeScrypt(passcode, cfg.claimedHash)
            : false;

      if (!valid) {
        res.status(401).json({ error: 'รหัสผ่านเจ้าหน้าที่ไม่ถูกต้อง' });
        return;
      }
      const signed = signStaffToken();
      res.json({
        ok: true,
        mode: cfg.mode,
        authenticated: true,
        token: signed.token,
        expiresAt: signed.expiresAt,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'เข้าสู่ระบบเจ้าหน้าที่ไม่สำเร็จ'),
      });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/backup', requireStaffAuth, async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.status(503).json({ error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase' });
        return;
      }
      const client = getSupabaseClient()!;
      const [periodsRes, overallRes, roundsRes, posItems, workloadRes] = await Promise.all([
        client.from('report_periods').select('*').order('buddhist_year', { ascending: false }),
        status.overallStateReady
          ? client.from('overall_meeting_states').select('*')
          : Promise.resolve({ data: [], error: null }),
        status.meetingRoundsReady
          ? client.from('overall_meeting_rounds').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        status.positionNumbersTableReady && status.positionNumbersColumnsReady
          ? fetchAllPositionTableRows(client)
          : status.workloadStateReady
            ? readPositionItemsFromWorkloadState(client).then((r) => r.items)
            : Promise.resolve([]),
        status.workloadStateReady
          ? client.from('workload_report_states').select('*').neq('id', 'staff_auth_config')
          : Promise.resolve({ data: [], error: null }),
      ]);

      res.json({
        exportedAt: new Date().toISOString(),
        district: 'สพป.แม่ฮ่องสอน เขต 1',
        periods: periodsRes.data ?? [],
        overall_meeting_states: overallRes.data ?? [],
        overall_meeting_rounds: roundsRes.data ?? [],
        school_position_numbers: posItems,
        workload_report_states: workloadRes.data ?? [],
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'สำรองข้อมูลไม่สำเร็จ'),
      });
    }
  });

  app.get('/api/status', async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      res.json(status);
    } catch (err) {
      res.status(500).json({
        configured: false,
        tablesReady: false,
        mode: 'preview',
        message: safeErrorMessage(err, 'เกิดข้อผิดพลาดในการตรวจสอบสถานะ'),
      });
    }
  });

  app.get('/api/schema-sql', (_req, res) => {
    try {
      const schemaPath = path.resolve(process.cwd(), 'supabase', 'schema.sql');
      if (fs.existsSync(schemaPath)) {
        const sql = fs.readFileSync(schemaPath, 'utf8');
        res.json({ sql });
        return;
      }
    } catch {
      // Fallback to embedded SQL on serverless environments
    }
    res.json({ sql: FALLBACK_SCHEMA_SQL });
  });

  app.get('/api/periods', async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.json({ mode: 'preview', periods: [] });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('report_periods')
        .select('*')
        .order('buddhist_year', { ascending: false })
        .order('month_number', { ascending: false });

      if (error) {
        throw new Error(error.message);
      }

      res.json({ mode: 'supabase', periods: data ?? [] });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดรายการงวดข้อมูลได้'),
      });
    }
  });

  app.delete('/api/periods', requireStaffAuth, async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.status(503).json({
          error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase หรือยังไม่ได้สร้างตารางข้อมูล',
        });
        return;
      }

      const client = getSupabaseClient()!;
      const { error } = await client
        .from('report_periods')
        .delete()
        .not('id', 'is', null);

      if (error) {
        throw new Error(error.message);
      }
      await writeActivityLog(client, {
        action_type: 'periods_clear',
        target_scope: 'periods',
        summary: 'ล้างข้อมูลงวดอัตรากำลังทั้งหมด',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถลบข้อมูลทั้งหมดได้'),
      });
    }
  });

  app.get('/api/periods/:id/records', async (req, res) => {
    try {
      const { id } = req.params;
      const status = await checkSupabaseStatus();

      if (!status.tablesReady) {
        res.json({ mode: 'preview', records: [] });
        return;
      }

      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'รหัสงวดข้อมูลไม่ถูกต้อง' });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('school_staffing_records')
        .select('*')
        .eq('period_id', id)
        .order('seq_no', { ascending: true })
        .range(0, 4999);

      if (error) {
        throw new Error(error.message);
      }

      const rows = (data ?? []) as Array<Record<string, unknown>>;
      const hasQuestionMarkCorruption = rows.some((row) => {
        const sName = String(row.school_name ?? '');
        const dist = String(row.district ?? '');
        return sName.includes('??') || dist.includes('??');
      });

      if (hasQuestionMarkCorruption) {
        try {
          const { data: periodsData } = await client
            .from('report_periods')
            .select('id, buddhist_year, month_number')
            .neq('id', id)
            .order('buddhist_year', { ascending: false })
            .order('month_number', { ascending: false })
            .limit(12);

          let refMap: Map<string, Record<string, unknown>> | null = null;
          let refLabel = '';
          for (const candidate of periodsData ?? []) {
            const { data: refRows } = await client
              .from('school_staffing_records')
              .select(
                'school_code, school_name, location_raw, subdistrict, district, province, school_size, school_type, project_name, special_feature'
              )
              .eq('period_id', candidate.id)
              .range(0, 4999);
            if (!refRows || refRows.length === 0) continue;
            const refCorrupted = refRows.some(
              (rr) =>
                String(rr.school_name ?? '').includes('??') ||
                String(rr.district ?? '').includes('??')
            );
            if (!refCorrupted) {
              refMap = new Map(
                refRows.map((rr) => [String(rr.school_code ?? ''), rr as Record<string, unknown>])
              );
              refLabel = `${candidate.buddhist_year}/${candidate.month_number}`;
              break;
            }
          }

          if (refMap && refMap.size > 0) {
            const textFields = [
              'school_name',
              'location_raw',
              'subdistrict',
              'district',
              'province',
              'school_type',
              'project_name',
              'special_feature',
            ] as const;

            const updates: Array<{ id: string; patch: Record<string, string> }> = [];
            for (const row of rows) {
              const code = String(row.school_code ?? '');
              const rowId = String(row.id ?? '');
              const ref = refMap.get(code);
              if (!ref || !rowId) continue;

              const patch: Record<string, string> = {};
              for (const field of textFields) {
                const curVal = String(row[field] ?? '');
                const refVal = String(ref[field] ?? '');
                if (curVal.includes('?') && refVal && !refVal.includes('?') && curVal.length === refVal.length) {
                  patch[field] = refVal;
                  row[field] = refVal;
                }
              }

              const curSize = String(row.school_size ?? '');
              if (curSize.includes('?')) {
                const studentsCount = Number(row.students_count ?? 0);
                const derivedSize =
                  studentsCount >= 720
                    ? 'ขนาดใหญ่'
                    : studentsCount >= 120
                      ? 'ขนาดกลาง'
                      : 'ขนาดเล็ก';
                patch.school_size = derivedSize;
                row.school_size = derivedSize;
              }

              if (Object.keys(patch).length > 0) {
                updates.push({ id: rowId, patch });
              }
            }

            if (updates.length > 0) {
              for (let i = 0; i < updates.length; i += 25) {
                await Promise.all(
                  updates.slice(i, i + 25).map((u) =>
                    client
                      .from('school_staffing_records')
                      .update(u.patch)
                      .eq('id', u.id)
                  )
                );
              }
              await writeActivityLog(client, {
                period_id: id,
                action_type: 'period_text_repair',
                target_scope: 'periods',
                summary: `กู้คืนชื่อโรงเรียนและข้อความภาษาไทยที่เสียหายเป็น "?" อัตโนมัติ (${updates.length} โรงเรียน) โดยอ้างอิงจากงวด ${refLabel}`,
                details: { repairedCount: updates.length, referencePeriod: refLabel },
              });
            }
          }
        } catch (repairErr) {
          console.error('Failed to auto-repair corrupted Thai text fields:', repairErr);
        }
      }

      res.json({ mode: 'supabase', records: rows });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดข้อมูลโรงเรียนได้'),
      });
    }
  });

  app.post('/api/periods', requireStaffAuth, async (req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.status(503).json({
          error:
            'ยังไม่ได้เชื่อมต่อ Supabase หรือยังไม่ได้สร้างตารางข้อมูล กรุณาตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY และรัน supabase/schema.sql ก่อนบันทึกงวดใหม่',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const buddhistYear = Number(body.buddhist_year);
      const monthNumber = Number(body.month_number);
      const periodNote = sanitizeText(body.period_note, 200);
      const sourceFilename = sanitizeText(body.source_filename, 255) || 'upload.csv';
      const overwrite = Boolean(body.overwrite);
      const rawRecords = body.records;

      if (!Number.isInteger(buddhistYear) || buddhistYear < 2500 || buddhistYear > 2700) {
        res.status(400).json({ error: 'ปี พ.ศ. ต้องอยู่ระหว่าง 2500 - 2700' });
        return;
      }

      if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
        res.status(400).json({ error: 'เดือนต้องอยู่ระหว่าง 1 - 12' });
        return;
      }

      if (!Array.isArray(rawRecords) || rawRecords.length === 0 || rawRecords.length > 5000) {
        res.status(400).json({ error: 'ไม่พบข้อมูลโรงเรียนที่ถูกต้องในไฟล์ที่นำเข้า' });
        return;
      }

      const records = sanitizeRecords(rawRecords).filter(
        (r) => r.school_code.length > 0 && r.school_name.length > 0
      );

      if (records.length === 0) {
        res.status(400).json({ error: 'ไม่พบรายการโรงเรียนที่สามารถบันทึกได้' });
        return;
      }

      const corruptedCount = records.filter(
        (r) =>
          r.school_name.includes('??') ||
          r.district.includes('??') ||
          r.subdistrict.includes('??')
      ).length;
      if (corruptedCount > 0 && corruptedCount >= Math.max(1, Math.floor(records.length * 0.1))) {
        res.status(400).json({
          error: `ไฟล์ CSV นี้มีข้อความภาษาไทยกลายเป็นเครื่องหมาย "?" จำนวน ${corruptedCount} โรงเรียน (เกิดจากการบันทึกเป็น CSV ธรรมดาใน Excel) — กรุณาบันทึกไฟล์ใหม่เป็น "CSV UTF-8 (Comma delimited) (*.csv)" แล้วอัปโหลดอีกครั้ง`,
        });
        return;
      }

      const corruptedCount = records.filter(
        (r) =>
          r.school_name.includes('??') ||
          r.district.includes('??') ||
          r.subdistrict.includes('??')
      ).length;
      if (corruptedCount > 0 && corruptedCount >= Math.max(1, Math.floor(records.length * 0.1))) {
        res.status(400).json({
          error: `ไฟล์ CSV นี้มีข้อความภาษาไทยกลายเป็นเครื่องหมาย "?" จำนวน ${corruptedCount} โรงเรียน (เกิดจากการบันทึกเป็น CSV ธรรมดาใน Excel) — กรุณาบันทึกไฟล์ใหม่เป็น "CSV UTF-8 (Comma delimited) (*.csv)" แล้วอัปโหลดอีกครั้ง`,
        });
        return;
      }

      let totalStudents = 0;
      let totalClassrooms = 0;
      let totalActualStaff = 0;
      let totalJ18Calc = 0;
      let totalCriteria = 0;
      let netDiff = 0;
      let diffTeacher = 0;
      let criteriaTeacher = 0;

      for (const r of records) {
        totalStudents += r.students_count;
        totalClassrooms += r.classrooms_count;
        totalActualStaff += r.actual_total;
        totalJ18Calc += r.j18_calc_total;
        totalCriteria += r.criteria_total;
        netDiff += r.diff_total;
        diffTeacher += r.diff_teacher;
        criteriaTeacher += r.criteria_teacher;
      }

      const netDiffPct =
        criteriaTeacher > 0 ? Number(((diffTeacher / criteriaTeacher) * 100).toFixed(2)) : 0;
      const monthLabel =
        THAI_MONTHS.find((m) => m.value === monthNumber)?.label ?? String(monthNumber);

      const client = getSupabaseClient()!;

      const { data: existing } = await client
        .from('report_periods')
        .select('id')
        .eq('buddhist_year', buddhistYear)
        .eq('month_number', monthNumber)
        .maybeSingle();

      if (existing && !overwrite) {
        res.status(409).json({
          error: `มีข้อมูลประจำเดือน${monthLabel} พ.ศ. ${buddhistYear} อยู่ในฐานข้อมูลแล้ว`,
          exists: true,
        });
        return;
      }

      let periodRow: ReportPeriod;
      if (existing) {
        const { data: updated, error: updErr } = await client
          .from('report_periods')
          .update({
            month_label: monthLabel,
            period_note: periodNote,
            source_filename: sourceFilename,
            total_schools: records.length,
            total_students: totalStudents,
            total_classrooms: totalClassrooms,
            total_actual_staff: totalActualStaff,
            total_j18_calc: totalJ18Calc,
            total_criteria: totalCriteria,
            net_diff: netDiff,
            net_diff_pct: netDiffPct,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
          .select()
          .single();

        if (updErr || !updated) {
          throw new Error(updErr?.message || 'อัปเดตงวดข้อมูลไม่สำเร็จ');
        }
        periodRow = updated as ReportPeriod;

        const { error: delErr } = await client
          .from('school_staffing_records')
          .delete()
          .eq('period_id', periodRow.id);
        if (delErr) {
          throw new Error(delErr.message);
        }
      } else {
        const { data: inserted, error: insErr } = await client
          .from('report_periods')
          .insert({
            buddhist_year: buddhistYear,
            month_number: monthNumber,
            month_label: monthLabel,
            period_note: periodNote,
            source_filename: sourceFilename,
            total_schools: records.length,
            total_students: totalStudents,
            total_classrooms: totalClassrooms,
            total_actual_staff: totalActualStaff,
            total_j18_calc: totalJ18Calc,
            total_criteria: totalCriteria,
            net_diff: netDiff,
            net_diff_pct: netDiffPct,
          })
          .select()
          .single();

        if (insErr || !inserted) {
          throw new Error(insErr?.message || 'สร้างงวดข้อมูลใหม่ไม่สำเร็จ');
        }
        periodRow = inserted as ReportPeriod;
      }

      const batchSize = 500;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize).map((r) => ({
          ...r,
          period_id: periodRow.id,
        }));
        const { error: recErr } = await client.from('school_staffing_records').insert(batch);
        if (recErr) {
          throw new Error(recErr.message);
        }
      }

      await writeActivityLog(client, {
        period_id: periodRow.id,
        action_type: existing ? 'period_overwrite' : 'period_upload',
        target_scope: 'periods',
        summary: `${existing ? 'อัปเดต' : 'นำเข้า'}ข้อมูลงวด ${monthLabel} พ.ศ. ${buddhistYear} (${records.length} โรงเรียน)`,
        details: {
          buddhist_year: buddhistYear,
          month_number: monthNumber,
          source_filename: sourceFilename,
          total_schools: records.length,
        },
      });

      res.status(201).json({ period: periodRow });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกข้อมูลลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  app.delete('/api/periods/:id', requireStaffAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.status(503).json({ error: 'ไม่สามารถลบข้อมูลในโหมดตัวอย่างได้' });
        return;
      }

      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'รหัสงวดข้อมูลไม่ถูกต้อง' });
        return;
      }

      const client = getSupabaseClient()!;
      const { error } = await client.from('report_periods').delete().eq('id', id);
      if (error) {
        throw new Error(error.message);
      }
      await writeActivityLog(client, {
        action_type: 'period_delete',
        target_scope: 'periods',
        summary: `ลบข้อมูลงวดรหัส ${id}`,
        details: { deleted_period_id: id },
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ลบงวดข้อมูลไม่สำเร็จ'),
      });
    }
  });

  app.delete('/api/years/:year', requireStaffAuth, async (req, res) => {
    try {
      const year = Number(req.params.year);
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.status(503).json({ error: 'ไม่สามารถลบข้อมูลในโหมดตัวอย่างได้' });
        return;
      }

      if (!Number.isInteger(year) || year < 2500 || year > 2700) {
        res.status(400).json({ error: 'ปี พ.ศ. ไม่ถูกต้อง' });
        return;
      }

      const client = getSupabaseClient()!;
      const { error } = await client
        .from('report_periods')
        .delete()
        .eq('buddhist_year', year);

      if (error) {
        throw new Error(error.message);
      }
      await writeActivityLog(client, {
        action_type: 'year_delete',
        target_scope: 'periods',
        summary: `ลบข้อมูลงวดทั้งหมดของปี พ.ศ. ${year}`,
        details: { buddhist_year: year },
      });
      res.json({ ok: true, deletedYear: year });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ลบข้อมูลรายปีไม่สำเร็จ'),
      });
    }
  });

  app.get('/api/student-breakdowns', async (req, res) => {
    try {
      const requestedSemester = sanitizeText(req.query.semester, 32);
      const status = await checkSupabaseStatus();

      if (!status.tablesReady || !status.studentBreakdownReady) {
        res.json({
          mode: 'preview',
          studentBreakdownReady: false,
          semester: '2569-2',
          semesters: ['2569-2'],
          records: SCHOOLMIS_2569_2_RECORDS,
        });
        return;
      }

      const client = getSupabaseClient()!;
      const { data: semRows, error: semErr } = await client
        .from('school_student_breakdowns')
        .select('semester')
        .range(0, 4999);

      if (semErr) {
        throw new Error(semErr.message);
      }

      const semesters = Array.from(
        new Set((semRows ?? []).map((r) => String(r.semester || '')).filter(Boolean))
      ).sort((a, b) => b.localeCompare(a));

      const effectiveSemester =
        requestedSemester === 'all'
          ? 'all'
          : requestedSemester && semesters.includes(requestedSemester)
            ? requestedSemester
            : requestedSemester || semesters[0] || '2569-2';

      let query = client
        .from('school_student_breakdowns')
        .select('*')
        .order('school_code', { ascending: true })
        .range(0, 4999);

      if (effectiveSemester !== 'all') {
        query = query.eq('semester', effectiveSemester);
      }

      const { data, error } = await query;
      if (error) {
        throw new Error(error.message);
      }

      res.json({
        mode: 'supabase',
        studentBreakdownReady: true,
        semester: effectiveSemester,
        semesters,
        records: data ?? [],
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดข้อมูลนักเรียนแยกชั้นได้'),
      });
    }
  });

  app.post('/api/student-breakdowns/seed', requireStaffAuth, async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.studentBreakdownReady) {
        res.status(503).json({
          error:
            'ยังไม่ได้สร้างตาราง school_student_breakdowns ใน Supabase กรุณารันคำสั่ง SQL ล่าสุดใน Supabase SQL Editor ก่อน',
        });
        return;
      }

      const client = getSupabaseClient()!;
      const now = new Date().toISOString();
      const seedPayload = SCHOOLMIS_2569_2_RECORDS.map((r) => ({
        ...r,
        updated_at: now,
      }));
      const { error: seedErr } = await client
        .from('school_student_breakdowns')
        .upsert(seedPayload, { onConflict: 'semester,school_code' });

      if (seedErr) {
        throw new Error(seedErr.message);
      }

      const { data: savedRows, error: fetchErr } = await client
        .from('school_student_breakdowns')
        .select('*')
        .eq('semester', '2569-2')
        .order('school_code', { ascending: true })
        .range(0, 4999);

      if (fetchErr) {
        throw new Error(fetchErr.message);
      }

      await writeActivityLog(client, {
        action_type: 'period_upload',
        target_scope: 'workload_report',
        summary: `นำเข้าข้อมูล SchoolMIS เริ่มต้น (2569-2) จำนวน ${(savedRows ?? seedPayload).length} โรงเรียน`,
        details: { semester: '2569-2', count: (savedRows ?? seedPayload).length },
      });

      res.status(201).json({
        ok: true,
        mode: 'supabase',
        semester: '2569-2',
        count: (savedRows ?? seedPayload).length,
        records: savedRows ?? seedPayload,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'นำเข้าข้อมูลเริ่มต้น SchoolMIS ไม่สำเร็จ'),
      });
    }
  });

  app.post('/api/student-breakdowns', requireStaffAuth, async (req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.studentBreakdownReady) {
        res.status(503).json({
          error:
            'ยังไม่ได้สร้างตาราง school_student_breakdowns ใน Supabase กรุณารันคำสั่ง SQL ล่าสุดใน Supabase SQL Editor ก่อนบันทึก',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const semester = sanitizeText(body.semester, 32) || '2569-2';
      const sourceFilename =
        sanitizeText(body.source_filename, 255) || 'schoolmis.csv';
      const rawRecords = body.records;

      if (!Array.isArray(rawRecords) || rawRecords.length === 0 || rawRecords.length > 5000) {
        res.status(400).json({ error: 'ไม่พบข้อมูลนักเรียนแยกชั้นในไฟล์ที่นำเข้า' });
        return;
      }

      const records = sanitizeStudentBreakdowns(
        rawRecords,
        semester,
        sourceFilename
      ).filter((r) => r.school_code.length > 0 && r.school_name.length > 0);

      if (records.length === 0) {
        res.status(400).json({ error: 'ไม่พบรายการโรงเรียนที่ถูกต้องในไฟล์ SchoolMIS' });
        return;
      }

      const client = getSupabaseClient()!;
      const batchSize = 500;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        const { error: upsertErr } = await client
          .from('school_student_breakdowns')
          .upsert(batch, { onConflict: 'semester,school_code' });
        if (upsertErr) {
          throw new Error(upsertErr.message);
        }
      }

      const { data: savedRows, error: fetchErr } = await client
        .from('school_student_breakdowns')
        .select('*')
        .eq('semester', semester)
        .order('school_code', { ascending: true })
        .range(0, 4999);

      if (fetchErr) {
        throw new Error(fetchErr.message);
      }

      await writeActivityLog(client, {
        action_type: 'period_upload',
        target_scope: 'workload_report',
        summary: `นำเข้าไฟล์ SchoolMIS "${sourceFilename}" (${records.length} โรงเรียน)`,
        details: { semester, sourceFilename, count: records.length },
      });

      res.status(201).json({
        ok: true,
        mode: 'supabase',
        semester,
        count: records.length,
        records: savedRows ?? records,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกข้อมูลนักเรียนแยกชั้นลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  app.delete('/api/student-breakdowns/:id', requireStaffAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.studentBreakdownReady) {
        res.status(503).json({ error: 'ไม่สามารถลบข้อมูลในโหมดตัวอย่างได้' });
        return;
      }

      if (!UUID_REGEX.test(id)) {
        res.status(400).json({ error: 'รหัสรายการโรงเรียนไม่ถูกต้อง' });
        return;
      }

      const client = getSupabaseClient()!;
      const { error } = await client
        .from('school_student_breakdowns')
        .delete()
        .eq('id', id);

      if (error) {
        throw new Error(error.message);
      }

      res.json({ ok: true, deletedId: id });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ลบข้อมูลโรงเรียนไม่สำเร็จ'),
      });
    }
  });

  app.delete('/api/student-breakdowns', requireStaffAuth, async (req, res) => {
    try {
      const semester = sanitizeText(req.query.semester, 32);
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.studentBreakdownReady) {
        res.status(503).json({ error: 'ไม่สามารถลบข้อมูลในโหมดตัวอย่างได้' });
        return;
      }

      const client = getSupabaseClient()!;
      let query = client.from('school_student_breakdowns').delete();
      if (semester && semester !== 'all') {
        query = query.eq('semester', semester);
      } else {
        query = query.not('id', 'is', null);
      }

      const { error } = await query;
      if (error) {
        throw new Error(error.message);
      }

      res.json({ ok: true, deletedSemester: semester || 'all' });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ลบข้อมูลนักเรียนแยกชั้นไม่สำเร็จ'),
      });
    }
  });

  // Overall Meeting State (Supabase-only persistence per period)
  app.get('/api/overall-state/:periodId', async (req, res) => {
    try {
      const { periodId } = req.params;
      if (!UUID_REGEX.test(periodId)) {
        res.status(400).json({ error: 'รหัสงวดข้อมูลไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.overallStateReady) {
        res.json({
          mode: status.mode,
          ready: false,
          sim_overrides: {},
          ui_settings: {},
        });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('overall_meeting_states')
        .select('sim_overrides, ui_settings, updated_at')
        .eq('period_id', periodId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      res.json({
        mode: 'supabase',
        ready: true,
        sim_overrides: data?.sim_overrides ?? {},
        ui_settings: data?.ui_settings ?? {},
        updated_at: data?.updated_at ?? null,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดการตั้งค่าและค่าจำลองได้'),
      });
    }
  });

  app.put('/api/overall-state/:periodId', requireStaffAuth, async (req, res) => {
    try {
      const { periodId } = req.params;
      if (!UUID_REGEX.test(periodId)) {
        res.status(400).json({ error: 'รหัสงวดข้อมูลไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.overallStateReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้สร้างตาราง overall_meeting_states ใน Supabase กรุณารัน SQL ในหน้าตั้งค่า Supabase',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const simOverrides = sanitizeSimOverrides(body.sim_overrides);
      const uiSettings = sanitizeUiSettings(body.ui_settings);
      const updatedAt = new Date().toISOString();

      const client = getSupabaseClient()!;
      const { error } = await client.from('overall_meeting_states').upsert(
        {
          period_id: periodId,
          sim_overrides: simOverrides,
          ui_settings: uiSettings,
          updated_at: updatedAt,
        },
        { onConflict: 'period_id' }
      );

      if (error) {
        throw new Error(error.message);
      }

      res.json({ ok: true, ready: true, updated_at: updatedAt });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกสถานะลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  app.patch('/api/overall-state/:periodId/transfers', requireStaffAuth, async (req, res) => {
    try {
      const { periodId } = req.params;
      if (!UUID_REGEX.test(periodId)) {
        res.status(400).json({ error: 'รหัสงวดข้อมูลไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.overallStateReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้สร้างตาราง overall_meeting_states ใน Supabase',
        });
        return;
      }

      const client = getSupabaseClient()!;
      const { data: existing, error: fetchErr } = await client
        .from('overall_meeting_states')
        .select('sim_overrides, ui_settings')
        .eq('period_id', periodId)
        .maybeSingle();
      if (fetchErr) throw new Error(fetchErr.message);

      const body = (req.body ?? {}) as Record<string, unknown>;
      const existingUi =
        existing?.ui_settings &&
        typeof existing.ui_settings === 'object' &&
        !Array.isArray(existing.ui_settings)
          ? (existing.ui_settings as Record<string, unknown>)
          : {};
      const nextUi = sanitizeUiSettings({
        ...existingUi,
        transfers: Array.isArray(body.transfers) ? body.transfers : [],
      });
      const updatedAt = new Date().toISOString();

      const { error } = await client.from('overall_meeting_states').upsert(
        {
          period_id: periodId,
          sim_overrides: existing?.sim_overrides ?? {},
          ui_settings: nextUi,
          updated_at: updatedAt,
        },
        { onConflict: 'period_id' }
      );
      if (error) throw new Error(error.message);

      res.json({
        ok: true,
        ready: true,
        transfers: (nextUi.transfers as unknown[]) ?? [],
        updated_at: updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกรายการตัดโอนลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  // Transparent Round-by-Round Meeting Snapshots (overall_meeting_rounds)
  app.get('/api/overall-rounds/:periodId', async (req, res) => {
    try {
      const { periodId } = req.params;
      if (!UUID_REGEX.test(periodId)) {
        res.status(400).json({ error: 'รหัสงวดข้อมูลไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.meetingRoundsReady) {
        res.json({ mode: status.mode, ready: false, rounds: [] });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('overall_meeting_rounds')
        .select(
          'id, period_id, round_no, round_title, meeting_date, summary_note, totals_summary, is_locked, created_at'
        )
        .eq('period_id', periodId)
        .order('round_no', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);

      res.json({ mode: 'supabase', ready: true, rounds: data ?? [] });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดรายการรอบประชุมได้'),
      });
    }
  });

  app.get('/api/overall-rounds/detail/:roundId', async (req, res) => {
    try {
      const { roundId } = req.params;
      if (!UUID_REGEX.test(roundId)) {
        res.status(400).json({ error: 'รหัสรอบประชุมไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.meetingRoundsReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้สร้างตาราง overall_meeting_rounds ใน Supabase',
        });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('overall_meeting_rounds')
        .select('*')
        .eq('id', roundId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) {
        res.status(404).json({ error: 'ไม่พบข้อมูลรอบประชุมที่เลือก' });
        return;
      }

      res.json({ mode: 'supabase', ready: true, round: data });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดรายละเอียดรอบประชุมได้'),
      });
    }
  });

  app.post('/api/overall-rounds/:periodId', requireStaffAuth, async (req, res) => {
    try {
      const { periodId } = req.params;
      if (!UUID_REGEX.test(periodId)) {
        res.status(400).json({ error: 'รหัสงวดข้อมูลไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.meetingRoundsReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้สร้างตาราง overall_meeting_rounds ใน Supabase กรุณารัน SQL ในหน้าตั้งค่า Supabase',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const roundTitle = sanitizeText(body.round_title, 180);
      if (!roundTitle) {
        res.status(400).json({ error: 'กรุณาระบุชื่อรอบการบันทึก / ครั้งที่ประชุม' });
        return;
      }
      const meetingDate = sanitizeText(body.meeting_date, 60);
      const summaryNote = sanitizeText(body.summary_note, 1000);
      const isLocked = Boolean(body.is_locked);

      const simOverrides = sanitizeSimOverrides(body.sim_overrides);
      const sanitizedUi = sanitizeUiSettings({
        ...(body.ui_settings && typeof body.ui_settings === 'object' && !Array.isArray(body.ui_settings)
          ? (body.ui_settings as Record<string, unknown>)
          : {}),
        ...(Array.isArray(body.transfers) ? { transfers: body.transfers } : {}),
        ...(body.special_areas && typeof body.special_areas === 'object'
          ? { specialAreas: body.special_areas }
          : {}),
      });

      const rawTotals =
        body.totals_summary && typeof body.totals_summary === 'object' && !Array.isArray(body.totals_summary)
          ? (body.totals_summary as Record<string, unknown>)
          : {};
      const totalsSummary = {
        schoolsCount: Math.max(0, Math.round(Number(rawTotals.schoolsCount) || 0)),
        studentsCount: Math.max(0, Math.round(Number(rawTotals.studentsCount) || 0)),
        diffAdmin: Math.round(Number(rawTotals.diffAdmin) || 0),
        diffTeacher: Math.round(Number(rawTotals.diffTeacher) || 0),
        realityTotal: Math.round(Number(rawTotals.realityTotal) || 0),
        transfersCount: Math.max(0, Math.round(Number(rawTotals.transfersCount) || 0)),
        transfersSeats: Math.max(0, Math.round(Number(rawTotals.transfersSeats) || 0)),
        specialAreaSchoolsCount: Math.max(
          0,
          Math.round(Number(rawTotals.specialAreaSchoolsCount) || 0)
        ),
      };

      const client = getSupabaseClient()!;
      const { data: latestRow, error: latestErr } = await client
        .from('overall_meeting_rounds')
        .select('round_no')
        .eq('period_id', periodId)
        .order('round_no', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (latestErr) throw new Error(latestErr.message);

      const nextRoundNo = (latestRow?.round_no ?? 0) + 1;

      const { data: inserted, error: insertErr } = await client
        .from('overall_meeting_rounds')
        .insert({
          period_id: periodId,
          round_no: nextRoundNo,
          round_title: roundTitle,
          meeting_date: meetingDate,
          summary_note: summaryNote,
          sim_overrides: simOverrides,
          ui_settings: sanitizedUi,
          transfers: sanitizedUi.transfers ?? [],
          special_areas: sanitizedUi.specialAreas ?? {},
          totals_summary: totalsSummary,
          is_locked: isLocked,
        })
        .select(
          'id, period_id, round_no, round_title, meeting_date, summary_note, totals_summary, is_locked, created_at'
        )
        .single();

      if (insertErr) throw new Error(insertErr.message);

      await writeActivityLog(client, {
        period_id: periodId,
        action_type: 'meeting_round_save',
        target_scope: 'overall_meeting',
        summary: `บันทึกรอบพิจารณาที่ ${nextRoundNo}: ${roundTitle}${
          isLocked ? ' (ล็อกรอบ)' : ''
        }`,
        details: {
          roundId: inserted.id,
          roundNo: nextRoundNo,
          totalsSummary,
        },
      });

      res.json({ ok: true, ready: true, round: inserted });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกรอบการประชุมลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  app.patch('/api/overall-rounds/:roundId/lock', requireStaffAuth, async (req, res) => {
    try {
      const { roundId } = req.params;
      if (!UUID_REGEX.test(roundId)) {
        res.status(400).json({ error: 'รหัสรอบประชุมไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.meetingRoundsReady) {
        res.status(503).json({ error: 'ยังไม่ได้สร้างตาราง overall_meeting_rounds ใน Supabase' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const isLocked = Boolean(body.is_locked);
      const client = getSupabaseClient()!;

      const { data, error } = await client
        .from('overall_meeting_rounds')
        .update({ is_locked: isLocked })
        .eq('id', roundId)
        .select('id, period_id, round_no, round_title, is_locked')
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) {
        res.status(404).json({ error: 'ไม่พบรอบประชุมที่ต้องการปรับสถานะ' });
        return;
      }

      await writeActivityLog(client, {
        period_id: data.period_id,
        action_type: 'meeting_round_lock',
        target_scope: 'overall_meeting',
        summary: `${isLocked ? 'ล็อกยืนยันมติ' : 'ปลดล็อก'} รอบที่ ${data.round_no}: ${data.round_title}`,
        details: { roundId: data.id, isLocked },
      });

      res.json({ ok: true, round: data });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ปรับสถานะล็อกรอบประชุมไม่สำเร็จ'),
      });
    }
  });

  app.delete('/api/overall-rounds/:roundId', requireStaffAuth, async (req, res) => {
    try {
      const { roundId } = req.params;
      if (!UUID_REGEX.test(roundId)) {
        res.status(400).json({ error: 'รหัสรอบประชุมไม่ถูกต้อง' });
        return;
      }
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.meetingRoundsReady) {
        res.status(503).json({ error: 'ยังไม่ได้สร้างตาราง overall_meeting_rounds ใน Supabase' });
        return;
      }

      const client = getSupabaseClient()!;
      const { data: existing, error: fetchErr } = await client
        .from('overall_meeting_rounds')
        .select('id, period_id, round_no, round_title, is_locked')
        .eq('id', roundId)
        .maybeSingle();

      if (fetchErr) throw new Error(fetchErr.message);
      if (!existing) {
        res.status(404).json({ error: 'ไม่พบรอบประชุมที่ต้องการลบ' });
        return;
      }
      if (existing.is_locked) {
        res.status(400).json({
          error: 'รอบนี้ถูกล็อกยืนยันมติแล้ว เพื่อความโปร่งใสไม่สามารถลบได้ (ปลดล็อกก่อนหากจำเป็น)',
        });
        return;
      }

      const { error: delErr } = await client
        .from('overall_meeting_rounds')
        .delete()
        .eq('id', roundId);
      if (delErr) throw new Error(delErr.message);

      await writeActivityLog(client, {
        period_id: existing.period_id,
        action_type: 'meeting_round_delete',
        target_scope: 'overall_meeting',
        summary: `ลบรอบบันทึกที่ ${existing.round_no}: ${existing.round_title}`,
        details: { roundId: existing.id },
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ลบรอบประชุมไม่สำเร็จ'),
      });
    }
  });

  // Activity Logs (Supabase-only; staff auth required for reading and managing)
  app.get('/api/logs', requireStaffAuth, async (req, res) => {
    try {
      const periodId = sanitizeText(req.query.periodId, 64);
      const limitRaw = Number(req.query.limit);
      const limit = Number.isFinite(limitRaw)
        ? Math.max(1, Math.min(1000, Math.round(limitRaw)))
        : 500;

      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.activityLogReady) {
        res.json({
          mode: status.mode,
          ready: false,
          logs: [],
        });
        return;
      }

      const client = getSupabaseClient()!;
      let query = client
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (periodId && UUID_REGEX.test(periodId)) {
        query = query.eq('period_id', periodId);
      }

      const { data, error } = await query;
      if (error) {
        throw new Error(error.message);
      }

      res.json({
        mode: 'supabase',
        ready: true,
        logs: data ?? [],
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดประวัติ Log ได้'),
      });
    }
  });

  app.post('/api/logs', requireStaffAuth, async (req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.activityLogReady) {
        res.status(202).json({ ok: false, ready: false });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const periodIdRaw = sanitizeText(body.period_id, 64);
      const periodId = periodIdRaw && UUID_REGEX.test(periodIdRaw) ? periodIdRaw : null;
      const actionType = sanitizeText(body.action_type, 64);
      const targetScope = sanitizeText(body.target_scope, 64) || 'overall_meeting';
      const schoolCode = sanitizeText(body.school_code, 32);
      const schoolName = sanitizeText(body.school_name, 200);
      const summary = sanitizeText(body.summary, 500);
      const details = sanitizeLogDetails(body.details);

      if (!actionType || !summary) {
        res.status(400).json({ error: 'ข้อมูล Log ไม่ครบถ้วน' });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('activity_logs')
        .insert({
          period_id: periodId,
          action_type: actionType,
          target_scope: targetScope,
          school_code: schoolCode,
          school_name: schoolName,
          summary,
          details,
        })
        .select()
        .single();

      if (error) {
        throw new Error(error.message);
      }

      res.status(201).json({ ok: true, ready: true, log: data });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึก Log ลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  app.delete('/api/logs', requireStaffAuth, async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.activityLogReady) {
        res.status(503).json({ error: 'ยังไม่ได้สร้างตาราง activity_logs ใน Supabase' });
        return;
      }

      const client = getSupabaseClient()!;
      const { count } = await client
        .from('activity_logs')
        .select('id', { count: 'exact', head: true });
      const deletedCount = typeof count === 'number' ? count : 0;

      const { error } = await client.from('activity_logs').delete().not('id', 'is', null);
      if (error) {
        throw new Error(error.message);
      }

      // Always leave a tamper-evident audit entry recording that logs were cleared
      await writeActivityLog(client, {
        action_type: 'logs_cleared',
        target_scope: 'system',
        summary: `ล้างประวัติ Log ทั้งหมด (${deletedCount} รายการ)`,
        details: { deletedCount, clearedAt: new Date().toISOString() },
      });

      res.json({ ok: true, deletedCount });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ล้างประวัติ Log ไม่สำเร็จ'),
      });
    }
  });

  // Workload Report State (Supabase-only replacement for localStorage)
  app.get('/api/workload-state', async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.workloadStateReady) {
        res.json({
          mode: status.mode,
          ready: false,
          schools_data: {},
          signoff_meta: {},
        });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('workload_report_states')
        .select('schools_data, signoff_meta, updated_at')
        .eq('id', 'default')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      res.json({
        mode: 'supabase',
        ready: true,
        schools_data: data?.schools_data ?? {},
        signoff_meta: data?.signoff_meta ?? {},
        updated_at: data?.updated_at ?? null,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดข้อมูลแบบรายงานปริมาณงานได้'),
      });
    }
  });

  app.put('/api/workload-state', requireStaffAuth, async (req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.workloadStateReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้สร้างตาราง workload_report_states ใน Supabase',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawSchoolsData =
        body.schools_data && typeof body.schools_data === 'object' && !Array.isArray(body.schools_data)
          ? body.schools_data
          : null;
      const rawSignoffMeta =
        body.signoff_meta && typeof body.signoff_meta === 'object' && !Array.isArray(body.signoff_meta)
          ? body.signoff_meta
          : null;

      if (body.schools_data !== undefined && !rawSchoolsData) {
        res.status(400).json({ error: 'รูปแบบข้อมูล schools_data ไม่ถูกต้อง' });
        return;
      }
      if (body.signoff_meta !== undefined && !rawSignoffMeta) {
        res.status(400).json({ error: 'รูปแบบข้อมูล signoff_meta ไม่ถูกต้อง' });
        return;
      }

      const schoolsData = rawSchoolsData
        ? (sanitizeJsonValue(rawSchoolsData, 0) as Record<string, unknown>)
        : {};
      const signoffMeta = rawSignoffMeta
        ? (sanitizeJsonValue(rawSignoffMeta, 0) as Record<string, unknown>)
        : {};

      const serializedSize = JSON.stringify(schoolsData).length + JSON.stringify(signoffMeta).length;
      if (serializedSize > 5_000_000) {
        res.status(400).json({ error: 'ขนาดข้อมูลแบบรายงานปริมาณงานเกินขีดจำกัด' });
        return;
      }

      const updatedAt = new Date().toISOString();
      const client = getSupabaseClient()!;
      const { error } = await client.from('workload_report_states').upsert(
        {
          id: 'default',
          schools_data: schoolsData,
          signoff_meta: signoffMeta,
          updated_at: updatedAt,
        },
        { onConflict: 'id' }
      );

      if (error) {
        throw new Error(error.message);
      }

      res.json({ ok: true, ready: true, updated_at: updatedAt });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกข้อมูลแบบรายงานปริมาณงานลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  // Position Numbers Registry (เลขที่ตำแหน่งแต่ละโรงเรียน & สพป. - Supabase-only)
  app.get('/api/position-numbers', async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.json({
          mode: status.mode,
          ready: false,
          items: [],
        });
        return;
      }

      const client = getSupabaseClient()!;

      if (status.positionNumbersTableReady && status.positionNumbersColumnsReady) {
        let items = await fetchAllPositionTableRows(client);
        // Auto-migrate from workload_report_states fallback if user newly created school_position_numbers
        if (items.length === 0 && status.workloadStateReady) {
          const fallback = await readPositionItemsFromWorkloadState(client);
          if (fallback.items.length > 0) {
            await writePositionItemsToTable(
              client,
              fallback.items,
              fallback.updatedAt || new Date().toISOString()
            );
            items = fallback.items;
          }
        }
        res.json({
          mode: 'supabase',
          ready: true,
          storage: 'table',
          schemaUpgradeNeeded: false,
          items,
        });
        return;
      }

      if (!status.workloadStateReady) {
        res.json({
          mode: status.mode,
          ready: false,
          items: [],
        });
        return;
      }

      const fallback = await readPositionItemsFromWorkloadState(client);
      res.json({
        mode: 'supabase',
        ready: true,
        storage: 'workload_state',
        schemaUpgradeNeeded: Boolean(
          status.positionNumbersTableReady && !status.positionNumbersColumnsReady
        ),
        items: fallback.items,
        updated_at: fallback.updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดข้อมูลเลขที่ตำแหน่งได้'),
      });
    }
  });

  app.put('/api/position-numbers', requireStaffAuth, async (req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้เชื่อมต่อตารางฐานข้อมูล Supabase',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const items = sanitizePositionNumbers(body.items);
      const seenPayNos = new Set<string>();
      for (const item of items) {
        const payKey = (item.directPayNo || '').trim().toLowerCase();
        if (!payKey) continue;
        if (seenPayNos.has(payKey)) {
          res.status(400).json({
            error: `ไม่สามารถบันทึกได้: พบเลขที่จ่ายตรงซ้ำ (${item.directPayNo})`,
          });
          return;
        }
        seenPayNos.add(payKey);
      }
      const updatedAt = new Date().toISOString();
      const client = getSupabaseClient()!;

      const result = await savePositionItemsToSupabase(client, status, items, updatedAt);
      res.json({
        ok: true,
        ready: true,
        storage: result.storage,
        schemaUpgradeNeeded: result.schemaUpgradeNeeded,
        count: items.length,
        updated_at: updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกเลขที่ตำแหน่งลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  app.post('/api/position-numbers/import-payroll', requireStaffAuth, async (req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้เชื่อมต่อตารางฐานข้อมูล Supabase',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const sourcePeriod = sanitizeText(body.sourcePeriod ?? body.source_period, 120);
      const sourceFilename = sanitizeText(body.sourceFilename ?? body.source_filename, 160);
      const replaceScopeRaw = sanitizeText(body.replaceScope ?? body.replace_scope, 32);
      const replaceScope: 'all' | 'matching_units' | 'merge' =
        replaceScopeRaw === 'matching_units'
          ? 'matching_units'
          : replaceScopeRaw === 'merge'
            ? 'merge'
            : 'all';

      // Strictly strip any personal fields (holderName, majorSubject, note) on server
      const incoming = sanitizePositionNumbers(body.items, {
        privacyStrip: true,
        defaultSourcePeriod: sourcePeriod,
      });

      if (incoming.length === 0) {
        res.status(400).json({
          error: 'ไม่พบรายการเลขที่ตำแหน่งที่ถูกต้องสำหรับนำเข้า',
        });
        return;
      }

      // Deduplicate incoming rows ONLY by non-empty directPayNo (positionNo may repeat)
      const dedupedIncoming: SanitizedPositionNumberItem[] = [];
      const seenIncomingPayNos = new Set<string>();
      for (const item of incoming) {
        const payKey = (item.directPayNo || '').trim().toLowerCase();
        if (payKey) {
          if (seenIncomingPayNos.has(payKey)) continue;
          seenIncomingPayNos.add(payKey);
        }
        dedupedIncoming.push(item);
      }

      const client = getSupabaseClient()!;
      const updatedAt = new Date().toISOString();

      let currentItems: SanitizedPositionNumberItem[] = [];
      if (replaceScope !== 'all') {
        if (status.positionNumbersTableReady && status.positionNumbersColumnsReady) {
          currentItems = await fetchAllPositionTableRows(client);
        } else if (status.workloadStateReady) {
          currentItems = (await readPositionItemsFromWorkloadState(client)).items;
        }
      }

      let finalItems: SanitizedPositionNumberItem[];
      if (replaceScope === 'all') {
        finalItems = dedupedIncoming;
      } else if (replaceScope === 'matching_units') {
        const importedUnits = new Set(dedupedIncoming.map((x) => x.schoolCode));
        const kept = currentItems.filter((x) => !importedUnits.has(x.schoolCode));
        finalItems = [...kept, ...dedupedIncoming];
      } else {
        const makeMergeKeyCounter = () => {
          const posOcc = new Map<string, number>();
          return (item: SanitizedPositionNumberItem): string => {
            const payKey = (item.directPayNo || '').trim().toLowerCase();
            if (payKey) return `pay::${payKey}`;
            const base = `pos::${item.schoolCode}::${item.positionNo.toLowerCase()}`;
            const occ = (posOcc.get(base) ?? 0) + 1;
            posOcc.set(base, occ);
            return `${base}#${occ}`;
          };
        };

        const incomingKeyOf = makeMergeKeyCounter();
        const incomingByKey = new Map<string, SanitizedPositionNumberItem>();
        for (const item of dedupedIncoming) {
          incomingByKey.set(incomingKeyOf(item), item);
        }

        const existingKeyOf = makeMergeKeyCounter();
        const merged: SanitizedPositionNumberItem[] = [];
        const matchedKeys = new Set<string>();
        const usedPayNos = new Set<string>();
        for (const existing of currentItems) {
          const key = existingKeyOf(existing);
          const replacement = incomingByKey.get(key);
          if (replacement) {
            matchedKeys.add(key);
            const nextItem = {
              ...replacement,
              id: existing.id,
              note: existing.note,
              majorSubject: existing.majorSubject,
            };
            const pKey = (nextItem.directPayNo || '').trim().toLowerCase();
            if (pKey) usedPayNos.add(pKey);
            merged.push(nextItem);
          } else {
            const pKey = (existing.directPayNo || '').trim().toLowerCase();
            if (pKey) usedPayNos.add(pKey);
            merged.push(existing);
          }
        }
        for (const [key, item] of incomingByKey.entries()) {
          if (!matchedKeys.has(key)) {
            const pKey = (item.directPayNo || '').trim().toLowerCase();
            if (pKey && usedPayNos.has(pKey)) continue;
            if (pKey) usedPayNos.add(pKey);
            merged.push(item);
          }
        }
        finalItems = merged;
      }

      const result = await savePositionItemsToSupabase(client, status, finalItems, updatedAt);

      if (status.workloadStateReady && body.genderSummary && typeof body.genderSummary === 'object') {
        const cleanGender = sanitizeStaffGenderSummary(body.genderSummary, sourcePeriod);
        if (cleanGender.units.length > 0) {
          await client.from('workload_report_states').upsert(
            {
              id: 'staff_gender_summary',
              schools_data: cleanGender,
              signoff_meta: { units: cleanGender.units.length, sourcePeriod: cleanGender.sourcePeriod },
              updated_at: updatedAt,
            },
            { onConflict: 'id' }
          );
        }
      }

      const schoolUnits = new Set(
        dedupedIncoming.filter((x) => x.unitType !== 'district_office').map((x) => x.schoolCode)
      );
      const districtOfficeCount = dedupedIncoming.filter(
        (x) => x.unitType === 'district_office'
      ).length;
      const vacantCount = dedupedIncoming.filter((x) => x.status === 'vacant').length;
      const occupiedCount = dedupedIncoming.length - vacantCount;

      await writeActivityLog(client, {
        action_type: 'position_number_import',
        target_scope: 'position_numbers',
        summary: `นำเข้าเลขที่ตำแหน่งจากบัญชีถือจ่าย ${dedupedIncoming.length} ตำแหน่ง (${schoolUnits.size} โรงเรียน${
          districtOfficeCount > 0 ? ` + สพป. ${districtOfficeCount} อัตรา` : ''
        } · ว่าง ${vacantCount} · ปลอดข้อมูลส่วนบุคคล)`,
        details: {
          importedCount: dedupedIncoming.length,
          totalCount: finalItems.length,
          schoolUnitsCount: schoolUnits.size,
          districtOfficeCount,
          vacantCount,
          occupiedCount,
          replaceScope,
          sourcePeriod,
          sourceFilename,
          privacyStripped: true,
        },
      });

      res.json({
        ok: true,
        ready: true,
        storage: result.storage,
        schemaUpgradeNeeded: result.schemaUpgradeNeeded,
        importedCount: dedupedIncoming.length,
        totalCount: finalItems.length,
        schoolUnitsCount: schoolUnits.size,
        districtOfficeCount,
        vacantCount,
        occupiedCount,
        items: finalItems,
        updated_at: updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'นำเข้าเลขที่ตำแหน่งจากบัญชีถือจ่ายไม่สำเร็จ'),
      });
    }
  });

  // Position Verifications / Certifications (Supabase workload_report_states id='position_verifications')
  function sanitizeVerificationMap(raw: unknown): Record<string, {
    positionId: string;
    status: 'verified' | 'issue';
    verifiedAt: string;
    verifiedBy: string;
    note: string;
    signature: string;
  }> {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out: Record<string, {
      positionId: string;
      status: 'verified' | 'issue';
      verifiedAt: string;
      verifiedBy: string;
      note: string;
      signature: string;
    }> = {};
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      const positionId = sanitizeText(key, 80);
      if (!positionId || !val || typeof val !== 'object' || Array.isArray(val)) continue;
      const obj = val as Record<string, unknown>;
      const statusRaw = sanitizeText(obj.status, 20);
      if (statusRaw !== 'verified' && statusRaw !== 'issue') continue;
      out[positionId] = {
        positionId,
        status: statusRaw,
        verifiedAt: sanitizeText(obj.verifiedAt, 64) || new Date().toISOString(),
        verifiedBy: sanitizeText(obj.verifiedBy, 120),
        note: sanitizeText(obj.note, 400),
        signature: sanitizeText(obj.signature, 400),
      };
    }
    return out;
  }

  app.get('/api/position-verifications', async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.workloadStateReady) {
        res.json({
          ready: false,
          verifications: {},
          updated_at: null,
        });
        return;
      }

      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('workload_report_states')
        .select('schools_data, updated_at')
        .eq('id', 'position_verifications')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      const rawObj =
        data?.schools_data && typeof data.schools_data === 'object' && !Array.isArray(data.schools_data)
          ? (data.schools_data as Record<string, unknown>)
          : {};
      res.json({
        ready: true,
        verifications: sanitizeVerificationMap(rawObj.items),
        updated_at: data?.updated_at ?? null,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดสถานะการรับรองตำแหน่งได้'),
      });
    }
  });

  app.post('/api/position-verifications/batch', requireStaffAuth, async (req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.workloadStateReady) {
        res.status(503).json({
          ready: false,
          error: 'ยังไม่ได้เชื่อมต่อตารางฐานข้อมูล Supabase สำหรับบันทึกการรับรองตำแหน่ง',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const updatesRaw = Array.isArray(body.updates) ? body.updates : [];
      if (updatesRaw.length === 0) {
        res.status(400).json({ error: 'ไม่มีรายการที่จะอัปเดตสถานะการรับรอง' });
        return;
      }

      const client = getSupabaseClient()!;
      const { data: existingRow, error: readErr } = await client
        .from('workload_report_states')
        .select('schools_data')
        .eq('id', 'position_verifications')
        .maybeSingle();

      if (readErr) {
        throw new Error(readErr.message);
      }

      const existingObj =
        existingRow?.schools_data &&
        typeof existingRow.schools_data === 'object' &&
        !Array.isArray(existingRow.schools_data)
          ? (existingRow.schools_data as Record<string, unknown>)
          : {};
      const nextMap = sanitizeVerificationMap(existingObj.items);
      const nowIso = new Date().toISOString();

      let verifiedCount = 0;
      let issueCount = 0;
      let clearedCount = 0;

      for (const rawEntry of updatesRaw.slice(0, 5000)) {
        if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
        const entry = rawEntry as Record<string, unknown>;
        const positionId = sanitizeText(entry.positionId, 80);
        if (!positionId) continue;
        const nextStatus = sanitizeText(entry.status, 20);
        if (nextStatus === 'clear') {
          if (nextMap[positionId]) {
            delete nextMap[positionId];
            clearedCount += 1;
          }
          continue;
        }
        if (nextStatus !== 'verified' && nextStatus !== 'issue') continue;
        nextMap[positionId] = {
          positionId,
          status: nextStatus,
          verifiedAt: nowIso,
          verifiedBy: sanitizeText(entry.verifiedBy, 120) || 'เจ้าหน้าที่',
          note: sanitizeText(entry.note, 400),
          signature: sanitizeText(entry.signature, 400),
        };
        if (nextStatus === 'verified') verifiedCount += 1;
        else issueCount += 1;
      }

      const totalCount = Object.keys(nextMap).length;
      const { error: upErr } = await client.from('workload_report_states').upsert(
        {
          id: 'position_verifications',
          schools_data: { items: nextMap },
          signoff_meta: { count: totalCount },
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );
      if (upErr) {
        throw new Error(upErr.message);
      }

      const logRaw = body.logEntry;
      if (logRaw && typeof logRaw === 'object' && !Array.isArray(logRaw)) {
        const logObj = logRaw as Record<string, unknown>;
        const actionType = sanitizeText(logObj.action_type, 64) || 'position_verify';
        const summary = sanitizeText(logObj.summary, 500);
        if (summary) {
          const periodIdRaw = sanitizeText(logObj.period_id, 64);
          await writeActivityLog(client, {
            period_id: periodIdRaw && UUID_REGEX.test(periodIdRaw) ? periodIdRaw : null,
            action_type: actionType,
            target_scope: 'position_numbers',
            school_code: sanitizeText(logObj.school_code, 32),
            school_name: sanitizeText(logObj.school_name, 200),
            summary,
            details: {
              ...sanitizeLogDetails(logObj.details),
              verifiedCount,
              issueCount,
              clearedCount,
            },
          });
        }
      }

      res.json({
        ok: true,
        ready: true,
        verifications: nextMap,
        updated_at: nowIso,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'บันทึกสถานะการรับรองตำแหน่งลง Supabase ไม่สำเร็จ'),
      });
    }
  });

  function sanitizePair(raw: unknown): { male: number; female: number } {
    const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const toNonNegInt = (v: unknown) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n > 0 ? Math.min(n, 10000) : 0;
    };
    return {
      male: toNonNegInt(obj.male),
      female: toNonNegInt(obj.female),
    };
  }

  function sanitizeStaffGenderSummary(raw: unknown, fallbackPeriod = '') {
    const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const sourcePeriod = sanitizeText(obj.sourcePeriod, 120) || fallbackPeriod || 'บัญชีถือจ่าย จ.18';
    const rawUnits = Array.isArray(obj.units) ? obj.units : [];
    const units = rawUnits.slice(0, 500).map((entry) => {
      const u = entry && typeof entry === 'object' && !Array.isArray(entry) ? (entry as Record<string, unknown>) : {};
      const unitType: 'school' | 'district_office' =
        u.unitType === 'district_office' ? 'district_office' : 'school';
      const director = sanitizePair(u.director);
      const deputy = sanitizePair(u.deputy);
      const teacher = sanitizePair(u.teacher);
      const districtAdmin = sanitizePair(u.districtAdmin);
      const supervisor = sanitizePair(u.supervisor);
      const other = sanitizePair(u.other);
      const totalMale =
        director.male + deputy.male + teacher.male + districtAdmin.male + supervisor.male + other.male;
      const totalFemale =
        director.female +
        deputy.female +
        teacher.female +
        districtAdmin.female +
        supervisor.female +
        other.female;
      const vacantRaw = Math.round(Number(u.vacantCount));
      const vacantCount = Number.isFinite(vacantRaw) && vacantRaw > 0 ? Math.min(vacantRaw, 10000) : 0;
      return {
        unitKey: sanitizeText(u.unitKey, 160),
        schoolName: sanitizeText(u.schoolName, 200),
        unitType,
        director,
        deputy,
        teacher,
        districtAdmin,
        supervisor,
        other,
        totalMale,
        totalFemale,
        vacantCount,
      };
    }).filter((u) => u.unitKey && u.schoolName);
    return { sourcePeriod, units };
  }

  app.get('/api/staff-gender-summary', async (_req, res) => {
    try {
      const status = await checkSupabaseStatus();
      if (!status.tablesReady || !status.workloadStateReady) {
        res.json({ ready: false, data: null, updated_at: null });
        return;
      }
      const client = getSupabaseClient()!;
      const { data, error } = await client
        .from('workload_report_states')
        .select('schools_data, updated_at')
        .eq('id', 'staff_gender_summary')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data?.schools_data) {
        res.json({ ready: true, data: null, updated_at: null });
        return;
      }
      res.json({
        ready: true,
        data: sanitizeStaffGenderSummary(data.schools_data),
        updated_at: data.updated_at ?? null,
      });
    } catch (err) {
      res.status(500).json({
        error: safeErrorMessage(err, 'ไม่สามารถโหลดสรุปสัดส่วนข้าราชการชาย/หญิงได้'),
      });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'ไม่พบ API Endpoint ที่ร้องขอ' });
  });

  return app;
}

const app = createApiApp();
export default app;
