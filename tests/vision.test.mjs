import test from "node:test";import assert from "node:assert";
import {parseGroundCommand,groundToPhysical,parseGroundReply} from "../src/lib/vision.js";
test("ground parse click variants",()=>{
 assert.deepEqual(parseGroundCommand("Save button-e click koro"),{target:"Save",action:"click"});
 assert.deepEqual(parseGroundCommand("click the Save button"),{target:"Save",action:"click"});
 assert.deepEqual(parseGroundCommand("comment box khuje click koro"),{target:"comment box",action:"click"});
 assert.deepEqual(parseGroundCommand("Post button ta dekhao"),{target:"Post",action:"locate"});
 assert.equal(parseGroundCommand("click koro"),null);
 assert.equal(parseGroundCommand("ajker weather kemon"),null);});
test("coords physical per monitor scaling/offset",()=>{
 const mon={x:1920,y:-200,width:2560,height:1440,scale:1.5};
 assert.deepEqual(groundToPhysical({x:500,y:500},mon),{x:3200,y:520,nx:.5,ny:.5});
 assert.equal(groundToPhysical({x:0,y:1000},mon).y,1240);});
test("reply parse rejects junk/out of range",()=>{
 assert.equal(parseGroundReply('{"found":true,"x":762,"y":780,"confidence":0.9}').x,762);
 assert.equal(parseGroundReply('{"found":false}').found,false);
 assert.equal(parseGroundReply('{"found":true,"x":5000,"y":1}'),null);
 assert.equal(parseGroundReply("no json"),null);});
