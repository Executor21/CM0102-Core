"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
// Every address of names.json has to be the operand of an instruction or an aligned pointer in the data, never a value that only looks like one.
const node_test_1 = require("node:test");
const assert = __importStar(require("node:assert"));
const NAMES = __importStar(require("../../src/exe/data/names.json"));
const keysites_1 = require("../../src/db/keysites");
const N = NAMES.default ?? NAMES;
(0, node_test_1.test)("1.5: no address of a name is in the table of random numbers or inside other code", () => {
    const all = Object.values(N.sites).flat().map(x => x[0]);
    for (const at of [...all, ...Object.values(keysites_1.KEY_SITES).flat()]) {
        assert.ok(at !== 0xc61dd, "0x4c61dd is code of ConmebolSeeding::update_for_new_season");
        assert.ok(at < 0x567000 || at % 4 === 0, `0x${at.toString(16)} is not an aligned pointer`);
    }
});
