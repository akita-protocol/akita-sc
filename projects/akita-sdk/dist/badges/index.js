"use strict";Object.defineProperty(exports, "__esModule", {value: true}); function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; } function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } var _class; var _class2; var _class3; var _class4;

var _chunkZGCVKZRLjs = require('../chunk-ZGCVKZRL.js');


var _chunkNIQFYFVJjs = require('../chunk-NIQFYFVJ.js');
require('../chunk-QLFTRPVJ.js');
require('../chunk-WXNDITZI.js');
require('../chunk-ZBQUQOUN.js');
require('../chunk-PZ5AY32C.js');

// src/badges/index.ts
var _algokitutils = require('@algorandfoundation/algokit-utils');

// src/generated/BadgeRegistryClient.ts
var _apparc56 = require('@algorandfoundation/algokit-utils/types/app-arc56');


var _appclient = require('@algorandfoundation/algokit-utils/types/app-client');
var _appfactory = require('@algorandfoundation/algokit-utils/types/app-factory');
var APP_SPEC = { "name": "BadgeRegistry", "structs": { "DesignInfo": [{ "name": "issuer", "type": "address" }, { "name": "approved", "type": "bool" }, { "name": "uri", "type": "string" }], "IssuerInfo": [{ "name": "app", "type": "uint64" }, { "name": "listed", "type": "bool" }, { "name": "name", "type": "string" }, { "name": "image", "type": "string" }, { "name": "criteria", "type": "string" }] }, "methods": [{ "name": "create", "args": [{ "type": "string", "name": "version" }, { "type": "uint64", "name": "akitaDAO" }], "returns": { "type": "void" }, "actions": { "create": ["NoOp"], "call": [] }, "readonly": false, "events": [], "recommendations": {} }, { "name": "setIssuer", "args": [{ "type": "pay", "name": "payment" }, { "type": "string", "name": "name" }, { "type": "string", "name": "image" }, { "type": "string", "name": "criteria" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Create or replace the sender's profile. Clears its listing.", "events": [{ "name": "IssuerChanged", "args": [{ "type": "address", "name": "issuer" }, { "type": "uint64", "name": "app" }, { "type": "bool", "name": "listed" }, { "type": "bool", "name": "exists", "desc": "false when the profile was removed." }] }], "recommendations": {} }, { "name": "removeIssuer", "args": [], "returns": { "type": "uint64" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Delete the sender's profile and refund its deposit.", "events": [{ "name": "IssuerChanged", "args": [{ "type": "address", "name": "issuer" }, { "type": "uint64", "name": "app" }, { "type": "bool", "name": "listed" }, { "type": "bool", "name": "exists", "desc": "false when the profile was removed." }] }], "recommendations": {} }, { "name": "proposeDesign", "args": [{ "type": "pay", "name": "payment" }, { "type": "byte[32]", "name": "hash" }, { "type": "string", "name": "uri" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Propose a badge design for review: `hash` is the metadata hash its NFTs will carry, `uri` where\nits files are. The sender becomes the design's issuer. Takes a deposit of exactly `designCost`.", "events": [{ "name": "DesignChanged", "args": [{ "type": "byte[32]", "name": "hash" }, { "type": "address", "name": "issuer" }, { "type": "bool", "name": "approved" }, { "type": "bool", "name": "exists", "desc": "false when the design was removed." }] }], "recommendations": {} }, { "name": "removeDesign", "args": [{ "type": "byte[32]", "name": "hash" }], "returns": { "type": "uint64" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Remove a design the sender proposed and refund its deposit. Badges already granted stay.", "events": [{ "name": "DesignChanged", "args": [{ "type": "byte[32]", "name": "hash" }, { "type": "address", "name": "issuer" }, { "type": "bool", "name": "approved" }, { "type": "bool", "name": "exists", "desc": "false when the design was removed." }] }], "recommendations": {} }, { "name": "setDesignApproved", "args": [{ "type": "byte[32]", "name": "hash" }, { "type": "bool", "name": "approved" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Approve a design once it renders, or withdraw the approval. Only the Akita DAO's wallet.", "events": [{ "name": "DesignChanged", "args": [{ "type": "byte[32]", "name": "hash" }, { "type": "address", "name": "issuer" }, { "type": "bool", "name": "approved" }, { "type": "bool", "name": "exists", "desc": "false when the design was removed." }] }], "recommendations": {} }, { "name": "setListed", "args": [{ "type": "address", "name": "issuer" }, { "type": "bool", "name": "listed" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "List or unlist an issuer. Only the Akita DAO's wallet.", "events": [{ "name": "IssuerChanged", "args": [{ "type": "address", "name": "issuer" }, { "type": "uint64", "name": "app" }, { "type": "bool", "name": "listed" }, { "type": "bool", "name": "exists", "desc": "false when the profile was removed." }] }], "recommendations": {} }, { "name": "issuerCost", "args": [{ "type": "address", "name": "issuer" }, { "type": "string", "name": "name" }, { "type": "string", "name": "image" }, { "type": "string", "name": "criteria" }], "returns": { "type": "uint64" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "desc": "The payment `setIssuer` takes from `issuer` for this profile: the growth in deposit, or zero\nwhen the new profile is no larger than the stored one.", "events": [], "recommendations": {} }, { "name": "designCost", "args": [{ "type": "string", "name": "uri" }], "returns": { "type": "uint64" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "desc": "The deposit `proposeDesign` takes for a design with this URI.", "events": [], "recommendations": {} }, { "name": "isApprovedDesign", "args": [{ "type": "address", "name": "issuer" }, { "type": "byte[32]", "name": "hash" }], "returns": { "type": "bool" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "desc": "Whether `hash` is a design `issuer` proposed and the DAO approved. The vault asks this on every grant.", "events": [], "recommendations": {} }, { "name": "getDesign", "args": [{ "type": "byte[32]", "name": "hash" }], "returns": { "type": "(address,bool,string)", "struct": "DesignInfo" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "events": [], "recommendations": {} }, { "name": "isIssuer", "args": [{ "type": "address", "name": "issuer" }], "returns": { "type": "bool" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "events": [], "recommendations": {} }, { "name": "getIssuer", "args": [{ "type": "address", "name": "issuer" }], "returns": { "type": "(uint64,bool,string,string,string)", "struct": "IssuerInfo" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "events": [], "recommendations": {} }, { "name": "update", "args": [{ "type": "string", "name": "newVersion" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["UpdateApplication"] }, "readonly": false, "events": [], "recommendations": {} }, { "name": "updateAkitaDAO", "args": [{ "type": "uint64", "name": "akitaDAO" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "events": [], "recommendations": {} }, { "name": "opUp", "args": [], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "events": [], "recommendations": {} }], "arcs": [22, 28], "desc": "Badge registry: the public profiles of badge issuers and which ones the Akita DAO lists, and the\nbadge designs (3D pins) the DAO has approved.\n\nAn issuer registers itself: the sender is the issuer, so an issuer app registers through an\ninner app call and its app ID is recorded when the caller app is also the sender. The profile is\ndisplay data only: any account can grant badges, registered or not.\n\nDesigns: a contract cannot open a 3D file, so the check is a review. An issuer proposes a design\nby the metadata hash its NFTs will carry (for ARC-3, the SHA-256 of the metadata JSON, which\nnames the pin's files), with a URI of the files. The DAO approves it once it has seen the pin\nrender. The BadgeVault asks `isApprovedDesign` on every grant and takes only NFTs of an approved\ndesign of the granting issuer. Unapproving or removing a design stops new grants of it; badges\nalready granted stay.\n\nListing is the DAO's mark that it has reviewed an issuer's criteria. Any change to a profile\nclears it, so a listed issuer cannot swap its name or criteria after review.\n\nDeposits are measured from this app's minimum balance. The issuer pays any growth with a\npayment argument of exactly that amount (zero otherwise) and is refunded any shrink.", "networks": {}, "state": { "schema": { "global": { "ints": 1, "bytes": 1 }, "local": { "ints": 0, "bytes": 0 } }, "keys": { "global": { "version": { "keyType": "AVMString", "valueType": "AVMString", "key": "dmVyc2lvbg==", "desc": "the current version of the contract" }, "akitaDAO": { "keyType": "AVMString", "valueType": "AVMUint64", "key": "YWtpdGFfZGFv", "desc": "the app ID of the Akita DAO" } }, "local": {}, "box": {} }, "maps": { "global": {}, "local": {}, "box": { "issuers": { "keyType": "address", "valueType": "IssuerInfo", "prefix": "aQ==" }, "designs": { "keyType": "AVMBytes", "valueType": "DesignInfo", "prefix": "ZA==" } } } }, "bareActions": { "create": [], "call": [] }, "sourceInfo": { "approval": { "sourceInfo": [{ "pc": [892, 993, 1317, 1371], "errorMessage": "Box must have value" }, { "pc": [624, 1501], "errorMessage": "ERR:errBgBa" }, { "pc": [439, 462, 490, 727], "errorMessage": "ERR:errBgBp" }, { "pc": [662], "errorMessage": "ERR:errBgDe" }, { "pc": [771, 889, 1315], "errorMessage": "ERR:errBgNd" }, { "pc": [795], "errorMessage": "ERR:errBgNi" }, { "pc": [515, 990, 1369], "errorMessage": "ERR:errBgNo" }, { "pc": [636, 1533], "errorMessage": "ERR:errBgTl" }, { "pc": [1447], "errorMessage": "ERR:errIupg" }, { "pc": [874, 976, 1413, 1483], "errorMessage": "ERR:errNdao" }, { "pc": [393, 426, 529, 540, 670, 714, 800, 808], "errorMessage": "account funded" }, { "pc": [867, 969, 1406, 1476, 1546], "errorMessage": "application exists" }, { "pc": [860, 962, 1399, 1417, 1469], "errorMessage": "check GlobalState exists" }, { "pc": [523, 775, 915, 1018, 1274, 1282], "errorMessage": "index out of bounds" }, { "pc": [294, 340, 356, 372, 595, 1055, 1071, 1087, 1158, 1383], "errorMessage": "invalid array length header" }, { "pc": [852, 954], "errorMessage": "invalid number of bytes for arc4.bool" }, { "pc": [301, 347, 363, 379, 602, 1062, 1078, 1094, 1165, 1390], "errorMessage": "invalid number of bytes for arc4.dynamic_array<arc4.uint8>" }, { "pc": [589, 757, 844, 946, 1049, 1240, 1248, 1301, 1331, 1356], "errorMessage": "invalid number of bytes for arc4.static_array<arc4.uint8, 32>" }, { "pc": [313, 1462], "errorMessage": "invalid number of bytes for arc4.uint64" }, { "pc": [334, 580], "errorMessage": "transaction type is pay" }], "pcOffsetMethod": "none" }, "clear": { "sourceInfo": [], "pcOffsetMethod": "none" } }, "source": { "approval": "I3ByYWdtYSB2ZXJzaW9uIDEzCiNwcmFnbWEgdHlwZXRyYWNrIGZhbHNlCiNwcmFnbWEgYXV0b3NhbHQgZmFsc2UKCi8vIEBhbGdvcmFuZGZvdW5kYXRpb24vYWxnb3JhbmQtdHlwZXNjcmlwdC9hcmM0L2luZGV4LmQudHM6OkNvbnRyYWN0LmFwcHJvdmFsUHJvZ3JhbSgpIC0+IHVpbnQ2NDoKbWFpbjoKICAgIGludGNibG9jayAwIDEgMzIgMiAyNTYgNDAwIDI1MDAKICAgIGJ5dGVjYmxvY2sgImkiIDB4MTUxZjdjNzUgImFraXRhX2RhbyIgMHgwMCAiZCIgIkVSUjplcnJCZ0JwIiAid2FsbGV0IiAiRVJSOmVyck5kYW8iIDB4YjQ0YmI2NWEgIkVSUjplcnJCZ05vIiAweDUyMWE3NDdmICJFUlI6ZXJyQmdOZCIgInZlcnNpb24iICJFUlI6ZXJyQmdCYSIgIkVSUjplcnJCZ1RsIgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjYzLTY0CiAgICAvLyBAY29udHJhY3QoeyBhdm1WZXJzaW9uOiAxMyB9KQogICAgLy8gZXhwb3J0IGNsYXNzIEJhZGdlUmVnaXN0cnkgZXh0ZW5kcyBVcGdyYWRlYWJsZUFraXRhQmFzZUNvbnRyYWN0IHsKICAgIHB1c2hieXRlcyAweGVhOTE4MGRkIC8vIG1ldGhvZCAidXBkYXRlKHN0cmluZyl2b2lkIgogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMAogICAgbWF0Y2ggbWFpbl91cGRhdGVfcm91dGVAMgoKbWFpbl9zd2l0Y2hfY2FzZV9uZXh0QDM6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjMtNjQKICAgIC8vIEBjb250cmFjdCh7IGF2bVZlcnNpb246IDEzIH0pCiAgICAvLyBleHBvcnQgY2xhc3MgQmFkZ2VSZWdpc3RyeSBleHRlbmRzIFVwZ3JhZGVhYmxlQWtpdGFCYXNlQ29udHJhY3QgewogICAgdHhuIE9uQ29tcGxldGlvbgogICAgIQogICAgYXNzZXJ0CiAgICB0eG4gQXBwbGljYXRpb25JRAogICAgYnogbWFpbl9jcmVhdGVfTm9PcEAyMAogICAgcHVzaGJ5dGVzcyAweDJjMWJlM2E1IDB4YWFlYmU5NDEgMHgwNmEzNjVlZSAweGQ3MjVmMmMzIDB4YWMzYzcwYWEgMHhiODAxYzUwNCAweDJkZmIwZGMyIDB4Y2IyYzlhNDUgMHhjYmQ4OGIxMCAweGM2NTU4MzQ1IDB4YzBjMjQ3ODEgMHg5NDVmM2M4OSAweDMzZTkyYzk0IDB4ODU0ZGVkZTAgLy8gbWV0aG9kICJzZXRJc3N1ZXIocGF5LHN0cmluZyxzdHJpbmcsc3RyaW5nKXZvaWQiLCBtZXRob2QgInJlbW92ZUlzc3VlcigpdWludDY0IiwgbWV0aG9kICJwcm9wb3NlRGVzaWduKHBheSxieXRlWzMyXSxzdHJpbmcpdm9pZCIsIG1ldGhvZCAicmVtb3ZlRGVzaWduKGJ5dGVbMzJdKXVpbnQ2NCIsIG1ldGhvZCAic2V0RGVzaWduQXBwcm92ZWQoYnl0ZVszMl0sYm9vbCl2b2lkIiwgbWV0aG9kICJzZXRMaXN0ZWQoYWRkcmVzcyxib29sKXZvaWQiLCBtZXRob2QgImlzc3VlckNvc3QoYWRkcmVzcyxzdHJpbmcsc3RyaW5nLHN0cmluZyl1aW50NjQiLCBtZXRob2QgImRlc2lnbkNvc3Qoc3RyaW5nKXVpbnQ2NCIsIG1ldGhvZCAiaXNBcHByb3ZlZERlc2lnbihhZGRyZXNzLGJ5dGVbMzJdKWJvb2wiLCBtZXRob2QgImdldERlc2lnbihieXRlWzMyXSkoYWRkcmVzcyxib29sLHN0cmluZykiLCBtZXRob2QgImlzSXNzdWVyKGFkZHJlc3MpYm9vbCIsIG1ldGhvZCAiZ2V0SXNzdWVyKGFkZHJlc3MpKHVpbnQ2NCxib29sLHN0cmluZyxzdHJpbmcsc3RyaW5nKSIsIG1ldGhvZCAidXBkYXRlQWtpdGFEQU8odWludDY0KXZvaWQiLCBtZXRob2QgIm9wVXAoKXZvaWQiCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAwCiAgICBtYXRjaCBzZXRJc3N1ZXIgcmVtb3ZlSXNzdWVyIHByb3Bvc2VEZXNpZ24gcmVtb3ZlRGVzaWduIHNldERlc2lnbkFwcHJvdmVkIHNldExpc3RlZCBpc3N1ZXJDb3N0IGRlc2lnbkNvc3QgaXNBcHByb3ZlZERlc2lnbiBnZXREZXNpZ24gaXNJc3N1ZXIgZ2V0SXNzdWVyIHVwZGF0ZUFraXRhREFPIG1haW5fb3BVcF9yb3V0ZUAxOAogICAgZXJyCgptYWluX29wVXBfcm91dGVAMTg6CiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MzAKICAgIC8vIG9wVXAoKTogdm9pZCB7IH0KICAgIGludGNfMSAvLyAxCiAgICByZXR1cm4KCm1haW5fY3JlYXRlX05vT3BAMjA6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjMtNjQKICAgIC8vIEBjb250cmFjdCh7IGF2bVZlcnNpb246IDEzIH0pCiAgICAvLyBleHBvcnQgY2xhc3MgQmFkZ2VSZWdpc3RyeSBleHRlbmRzIFVwZ3JhZGVhYmxlQWtpdGFCYXNlQ29udHJhY3QgewogICAgcHVzaGJ5dGVzIDB4Y2Q5YWQ2N2UgLy8gbWV0aG9kICJjcmVhdGUoc3RyaW5nLHVpbnQ2NCl2b2lkIgogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMAogICAgbWF0Y2ggY3JlYXRlCiAgICBlcnIKCm1haW5fdXBkYXRlX3JvdXRlQDI6CiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MzUKICAgIC8vIEBhYmltZXRob2QoeyBhbGxvd0FjdGlvbnM6IFsnVXBkYXRlQXBwbGljYXRpb24nXSB9KQogICAgdHhuIE9uQ29tcGxldGlvbgogICAgcHVzaGludCA0IC8vIFVwZGF0ZUFwcGxpY2F0aW9uCiAgICA9PQogICAgdHhuIEFwcGxpY2F0aW9uSUQKICAgICYmCiAgICBhc3NlcnQKICAgIGIgdXBkYXRlCgoKLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjpCYWRnZVJlZ2lzdHJ5LmNyZWF0ZVtyb3V0aW5nXSgpIC0+IHZvaWQ6CmNyZWF0ZToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo3MAogICAgLy8gQGFiaW1ldGhvZCh7IG9uQ3JlYXRlOiAncmVxdWlyZScgfSkKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDEKICAgIGR1cAogICAgaW50Y18wIC8vIDAKICAgIGV4dHJhY3RfdWludDE2IC8vIG9uIGVycm9yOiBpbnZhbGlkIGFycmF5IGxlbmd0aCBoZWFkZXIKICAgIGludGNfMyAvLyAyCiAgICArCiAgICBkaWcgMQogICAgbGVuCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LmR5bmFtaWNfYXJyYXk8YXJjNC51aW50OD4KICAgIGV4dHJhY3QgMiAwCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAyCiAgICBkdXAKICAgIGxlbgogICAgcHVzaGludCA4CiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnVpbnQ2NAogICAgYnRvaQogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE0CiAgICAvLyB2ZXJzaW9uID0gR2xvYmFsU3RhdGU8c3RyaW5nPih7IGtleTogR2xvYmFsU3RhdGVLZXlWZXJzaW9uIH0pCiAgICBieXRlYyAxMiAvLyAidmVyc2lvbiIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo3MgogICAgLy8gdGhpcy52ZXJzaW9uLnZhbHVlID0gdmVyc2lvbgogICAgdW5jb3ZlciAyCiAgICBhcHBfZ2xvYmFsX3B1dAogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE2CiAgICAvLyBha2l0YURBTyA9IEdsb2JhbFN0YXRlPEFwcGxpY2F0aW9uPih7IGtleTogR2xvYmFsU3RhdGVLZXlBa2l0YURBTyB9KQogICAgYnl0ZWNfMiAvLyAiYWtpdGFfZGFvIgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjczCiAgICAvLyB0aGlzLmFraXRhREFPLnZhbHVlID0gQXBwbGljYXRpb24oYWtpdGFEQU8pCiAgICBzd2FwCiAgICBhcHBfZ2xvYmFsX3B1dAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjcwCiAgICAvLyBAYWJpbWV0aG9kKHsgb25DcmVhdGU6ICdyZXF1aXJlJyB9KQogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5zZXRJc3N1ZXJbcm91dGluZ10oKSAtPiB2b2lkOgpzZXRJc3N1ZXI6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NzkKICAgIC8vIEBhYmltZXRob2QoKQogICAgdHhuIEdyb3VwSW5kZXgKICAgIGludGNfMSAvLyAxCiAgICAtCiAgICBkdXAKICAgIGd0eG5zIFR5cGVFbnVtCiAgICBpbnRjXzEgLy8gcGF5CiAgICA9PQogICAgYXNzZXJ0IC8vIHRyYW5zYWN0aW9uIHR5cGUgaXMgcGF5CiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGludGNfMCAvLyAwCiAgICBleHRyYWN0X3VpbnQxNiAvLyBvbiBlcnJvcjogaW52YWxpZCBhcnJheSBsZW5ndGggaGVhZGVyCiAgICBpbnRjXzMgLy8gMgogICAgKwogICAgZGlnIDEKICAgIGxlbgogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC5keW5hbWljX2FycmF5PGFyYzQudWludDg+CiAgICBleHRyYWN0IDIgMAogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMgogICAgZHVwCiAgICBpbnRjXzAgLy8gMAogICAgZXh0cmFjdF91aW50MTYgLy8gb24gZXJyb3I6IGludmFsaWQgYXJyYXkgbGVuZ3RoIGhlYWRlcgogICAgaW50Y18zIC8vIDIKICAgICsKICAgIGRpZyAxCiAgICBsZW4KICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuZHluYW1pY19hcnJheTxhcmM0LnVpbnQ4PgogICAgZXh0cmFjdCAyIDAKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDMKICAgIGR1cAogICAgaW50Y18wIC8vIDAKICAgIGV4dHJhY3RfdWludDE2IC8vIG9uIGVycm9yOiBpbnZhbGlkIGFycmF5IGxlbmd0aCBoZWFkZXIKICAgIGludGNfMyAvLyAyCiAgICArCiAgICBkaWcgMQogICAgbGVuCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LmR5bmFtaWNfYXJyYXk8YXJjNC51aW50OD4KICAgIGV4dHJhY3QgMiAwCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6ODEKICAgIC8vIGNvbnN0IGluZm8gPSB0aGlzLnByb2ZpbGUobmFtZSwgaW1hZ2UsIGNyaXRlcmlhKQogICAgY2FsbHN1YiBwcm9maWxlCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjMyCiAgICAvLyByZXR1cm4gR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MubWluQmFsYW5jZQogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0TWluQmFsYW5jZQogICAgc3dhcAogICAgY292ZXIgMgogICAgYXNzZXJ0IC8vIGFjY291bnQgZnVuZGVkCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjUKICAgIC8vIGlzc3VlcnMgPSBCb3hNYXA8QWNjb3VudCwgSXNzdWVySW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlUmVnaXN0cnlCb3hQcmVmaXhJc3N1ZXJzIH0pCiAgICBieXRlY18wIC8vICJpIgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjgzCiAgICAvLyBpZiAodGhpcy5pc3N1ZXJzKFR4bi5zZW5kZXIpLmV4aXN0cykgdGhpcy5pc3N1ZXJzKFR4bi5zZW5kZXIpLmRlbGV0ZSgpCiAgICB0eG4gU2VuZGVyCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjUKICAgIC8vIGlzc3VlcnMgPSBCb3hNYXA8QWNjb3VudCwgSXNzdWVySW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlUmVnaXN0cnlCb3hQcmVmaXhJc3N1ZXJzIH0pCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo4MwogICAgLy8gaWYgKHRoaXMuaXNzdWVycyhUeG4uc2VuZGVyKS5leGlzdHMpIHRoaXMuaXNzdWVycyhUeG4uc2VuZGVyKS5kZWxldGUoKQogICAgYm94X2xlbgogICAgYnVyeSAxCiAgICBieiBzZXRJc3N1ZXJfYWZ0ZXJfaWZfZWxzZUAzCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjUKICAgIC8vIGlzc3VlcnMgPSBCb3hNYXA8QWNjb3VudCwgSXNzdWVySW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlUmVnaXN0cnlCb3hQcmVmaXhJc3N1ZXJzIH0pCiAgICBieXRlY18wIC8vICJpIgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjgzCiAgICAvLyBpZiAodGhpcy5pc3N1ZXJzKFR4bi5zZW5kZXIpLmV4aXN0cykgdGhpcy5pc3N1ZXJzKFR4bi5zZW5kZXIpLmRlbGV0ZSgpCiAgICB0eG4gU2VuZGVyCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjUKICAgIC8vIGlzc3VlcnMgPSBCb3hNYXA8QWNjb3VudCwgSXNzdWVySW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlUmVnaXN0cnlCb3hQcmVmaXhJc3N1ZXJzIH0pCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo4MwogICAgLy8gaWYgKHRoaXMuaXNzdWVycyhUeG4uc2VuZGVyKS5leGlzdHMpIHRoaXMuaXNzdWVycyhUeG4uc2VuZGVyKS5kZWxldGUoKQogICAgYm94X2RlbAogICAgcG9wCgpzZXRJc3N1ZXJfYWZ0ZXJfaWZfZWxzZUAzOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjY1CiAgICAvLyBpc3N1ZXJzID0gQm94TWFwPEFjY291bnQsIElzc3VlckluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4SXNzdWVycyB9KQogICAgYnl0ZWNfMCAvLyAiaSIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo4NAogICAgLy8gdGhpcy5pc3N1ZXJzKFR4bi5zZW5kZXIpLnZhbHVlID0gY2xvbmUoaW5mbykKICAgIHR4biBTZW5kZXIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo2NQogICAgLy8gaXNzdWVycyA9IEJveE1hcDxBY2NvdW50LCBJc3N1ZXJJbmZvPih7IGtleVByZWZpeDogQmFkZ2VSZWdpc3RyeUJveFByZWZpeElzc3VlcnMgfSkKICAgIGNvbmNhdAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjg0CiAgICAvLyB0aGlzLmlzc3VlcnMoVHhuLnNlbmRlcikudmFsdWUgPSBjbG9uZShpbmZvKQogICAgZHVwCiAgICBib3hfZGVsCiAgICBwb3AKICAgIGRpZyAxCiAgICBib3hfcHV0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjMyCiAgICAvLyByZXR1cm4gR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MubWluQmFsYW5jZQogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0TWluQmFsYW5jZQogICAgc3dhcAogICAgY292ZXIgMgogICAgYXNzZXJ0IC8vIGFjY291bnQgZnVuZGVkCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6ODYKICAgIC8vIGxvZ2dlZEFzc2VydChwYXltZW50LnJlY2VpdmVyID09PSBHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcywgZXJyQmFkUGF5bWVudCkKICAgIGRpZyAzCiAgICBndHhucyBSZWNlaXZlcgogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgID09CiAgICBibnogc2V0SXNzdWVyX2FmdGVyX2Fzc2VydEA1CiAgICBieXRlYyA1IC8vICJFUlI6ZXJyQmdCcCIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ0JwCgpzZXRJc3N1ZXJfYWZ0ZXJfYXNzZXJ0QDU6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6ODcKICAgIC8vIGlmIChhZnRlciA+PSBiZWZvcmUpIHsKICAgIGRpZyAxCiAgICBkaWcgMwogICAgPj0KICAgIGJ6IHNldElzc3Vlcl9lbHNlX2JvZHlAOQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjg4CiAgICAvLyBsb2dnZWRBc3NlcnQocGF5bWVudC5hbW91bnQgPT09IGFmdGVyIC0gYmVmb3JlLCBlcnJCYWRQYXltZW50KQogICAgdW5jb3ZlciAzCiAgICBndHhucyBBbW91bnQKICAgIHVuY292ZXIgMgogICAgdW5jb3ZlciAzCiAgICAtCiAgICA9PQogICAgYm56IHNldElzc3Vlcl9hZnRlcl9pZl9lbHNlQDEyCiAgICBieXRlYyA1IC8vICJFUlI6ZXJyQmdCcCIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ0JwCgpzZXRJc3N1ZXJfYWZ0ZXJfaWZfZWxzZUAxMjoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo5MwogICAgLy8gZW1pdDxJc3N1ZXJDaGFuZ2VkPih7IGlzc3VlcjogVHhuLnNlbmRlciwgYXBwOiBpbmZvLmFwcCwgbGlzdGVkOiBmYWxzZSwgZXhpc3RzOiB0cnVlIH0pCiAgICB0eG4gU2VuZGVyCiAgICBzd2FwCiAgICBleHRyYWN0IDAgOAogICAgY29uY2F0CiAgICBwdXNoYnl0ZXMgMHg0MAogICAgY29uY2F0CiAgICBieXRlYyA4IC8vIG1ldGhvZCAiSXNzdWVyQ2hhbmdlZChhZGRyZXNzLHVpbnQ2NCxib29sLGJvb2wpIgogICAgc3dhcAogICAgY29uY2F0CiAgICBsb2cKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo3OQogICAgLy8gQGFiaW1ldGhvZCgpCiAgICBpbnRjXzEgLy8gMQogICAgcmV0dXJuCgpzZXRJc3N1ZXJfZWxzZV9ib2R5QDk6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6OTAKICAgIC8vIGxvZ2dlZEFzc2VydChwYXltZW50LmFtb3VudCA9PT0gMCwgZXJyQmFkUGF5bWVudCkKICAgIHVuY292ZXIgMwogICAgZ3R4bnMgQW1vdW50CiAgICBieiBzZXRJc3N1ZXJfYWZ0ZXJfYXNzZXJ0QDExCiAgICBieXRlYyA1IC8vICJFUlI6ZXJyQmdCcCIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ0JwCgpzZXRJc3N1ZXJfYWZ0ZXJfYXNzZXJ0QDExOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjkxCiAgICAvLyB0aGlzLnJlZnVuZChUeG4uc2VuZGVyLCBiZWZvcmUgLSBhZnRlcikKICAgIHR4biBTZW5kZXIKICAgIHVuY292ZXIgMwogICAgdW5jb3ZlciAzCiAgICAtCiAgICBjYWxsc3ViIHJlZnVuZAogICAgYiBzZXRJc3N1ZXJfYWZ0ZXJfaWZfZWxzZUAxMgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5yZW1vdmVJc3N1ZXJbcm91dGluZ10oKSAtPiB2b2lkOgpyZW1vdmVJc3N1ZXI6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjUKICAgIC8vIGlzc3VlcnMgPSBCb3hNYXA8QWNjb3VudCwgSXNzdWVySW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlUmVnaXN0cnlCb3hQcmVmaXhJc3N1ZXJzIH0pCiAgICBieXRlY18wIC8vICJpIgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjk5CiAgICAvLyBsb2dnZWRBc3NlcnQodGhpcy5pc3N1ZXJzKFR4bi5zZW5kZXIpLmV4aXN0cywgZXJyTm9Jc3N1ZXIpCiAgICB0eG4gU2VuZGVyCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjUKICAgIC8vIGlzc3VlcnMgPSBCb3hNYXA8QWNjb3VudCwgSXNzdWVySW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlUmVnaXN0cnlCb3hQcmVmaXhJc3N1ZXJzIH0pCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo5OQogICAgLy8gbG9nZ2VkQXNzZXJ0KHRoaXMuaXNzdWVycyhUeG4uc2VuZGVyKS5leGlzdHMsIGVyck5vSXNzdWVyKQogICAgYm94X2xlbgogICAgYnVyeSAxCiAgICBibnogcmVtb3ZlSXNzdWVyX2FmdGVyX2Fzc2VydEAzCiAgICBieXRlYyA5IC8vICJFUlI6ZXJyQmdObyIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ05vCgpyZW1vdmVJc3N1ZXJfYWZ0ZXJfYXNzZXJ0QDM6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjUKICAgIC8vIGlzc3VlcnMgPSBCb3hNYXA8QWNjb3VudCwgSXNzdWVySW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlUmVnaXN0cnlCb3hQcmVmaXhJc3N1ZXJzIH0pCiAgICBieXRlY18wIC8vICJpIgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjEwMAogICAgLy8gY29uc3QgYXBwID0gdGhpcy5pc3N1ZXJzKFR4bi5zZW5kZXIpLnZhbHVlLmFwcAogICAgdHhuIFNlbmRlcgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjY1CiAgICAvLyBpc3N1ZXJzID0gQm94TWFwPEFjY291bnQsIElzc3VlckluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4SXNzdWVycyB9KQogICAgY29uY2F0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTAwCiAgICAvLyBjb25zdCBhcHAgPSB0aGlzLmlzc3VlcnMoVHhuLnNlbmRlcikudmFsdWUuYXBwCiAgICBpbnRjXzAgLy8gMAogICAgcHVzaGludCA4CiAgICBib3hfZXh0cmFjdCAvLyBvbiBlcnJvcjogaW5kZXggb3V0IG9mIGJvdW5kcwogICAgYnRvaQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIzMgogICAgLy8gcmV0dXJuIEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzLm1pbkJhbGFuY2UKICAgIGdsb2JhbCBDdXJyZW50QXBwbGljYXRpb25BZGRyZXNzCiAgICBhY2N0X3BhcmFtc19nZXQgQWNjdE1pbkJhbGFuY2UKICAgIGFzc2VydCAvLyBhY2NvdW50IGZ1bmRlZAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjY1CiAgICAvLyBpc3N1ZXJzID0gQm94TWFwPEFjY291bnQsIElzc3VlckluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4SXNzdWVycyB9KQogICAgYnl0ZWNfMCAvLyAiaSIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMDIKICAgIC8vIHRoaXMuaXNzdWVycyhUeG4uc2VuZGVyKS5kZWxldGUoKQogICAgdHhuIFNlbmRlcgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjY1CiAgICAvLyBpc3N1ZXJzID0gQm94TWFwPEFjY291bnQsIElzc3VlckluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4SXNzdWVycyB9KQogICAgY29uY2F0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTAyCiAgICAvLyB0aGlzLmlzc3VlcnMoVHhuLnNlbmRlcikuZGVsZXRlKCkKICAgIGJveF9kZWwKICAgIHBvcAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIzMgogICAgLy8gcmV0dXJuIEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzLm1pbkJhbGFuY2UKICAgIGdsb2JhbCBDdXJyZW50QXBwbGljYXRpb25BZGRyZXNzCiAgICBhY2N0X3BhcmFtc19nZXQgQWNjdE1pbkJhbGFuY2UKICAgIGFzc2VydCAvLyBhY2NvdW50IGZ1bmRlZAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjEwMwogICAgLy8gY29uc3QgcmVmdW5kOiB1aW50NjQgPSBiZWZvcmUgLSB0aGlzLmFwcE1pbkJhbGFuY2UoKQogICAgLQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjEwNAogICAgLy8gdGhpcy5yZWZ1bmQoVHhuLnNlbmRlciwgcmVmdW5kKQogICAgdHhuIFNlbmRlcgogICAgZGlnIDEKICAgIGNhbGxzdWIgcmVmdW5kCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTA1CiAgICAvLyBlbWl0PElzc3VlckNoYW5nZWQ+KHsgaXNzdWVyOiBUeG4uc2VuZGVyLCBhcHAsIGxpc3RlZDogZmFsc2UsIGV4aXN0czogZmFsc2UgfSkKICAgIHR4biBTZW5kZXIKICAgIHVuY292ZXIgMgogICAgaXRvYgogICAgY29uY2F0CiAgICBieXRlY18zIC8vIDB4MDAKICAgIGNvbmNhdAogICAgYnl0ZWMgOCAvLyBtZXRob2QgIklzc3VlckNoYW5nZWQoYWRkcmVzcyx1aW50NjQsYm9vbCxib29sKSIKICAgIHN3YXAKICAgIGNvbmNhdAogICAgbG9nCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6OTcKICAgIC8vIEBhYmltZXRob2QoKQogICAgaXRvYgogICAgYnl0ZWNfMSAvLyAweDE1MWY3Yzc1CiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5wcm9wb3NlRGVzaWduW3JvdXRpbmddKCkgLT4gdm9pZDoKcHJvcG9zZURlc2lnbjoKICAgIHB1c2hieXRlcyAiIgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjExMwogICAgLy8gQGFiaW1ldGhvZCgpCiAgICB0eG4gR3JvdXBJbmRleAogICAgaW50Y18xIC8vIDEKICAgIC0KICAgIGR1cAogICAgZ3R4bnMgVHlwZUVudW0KICAgIGludGNfMSAvLyBwYXkKICAgID09CiAgICBhc3NlcnQgLy8gdHJhbnNhY3Rpb24gdHlwZSBpcyBwYXkKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDEKICAgIGR1cG4gMgogICAgbGVuCiAgICBpbnRjXzIgLy8gMzIKICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuc3RhdGljX2FycmF5PGFyYzQudWludDgsIDMyPgogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMgogICAgZHVwCiAgICBpbnRjXzAgLy8gMAogICAgZXh0cmFjdF91aW50MTYgLy8gb24gZXJyb3I6IGludmFsaWQgYXJyYXkgbGVuZ3RoIGhlYWRlcgogICAgaW50Y18zIC8vIDIKICAgICsKICAgIGRpZyAxCiAgICBsZW4KICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuZHluYW1pY19hcnJheTxhcmM0LnVpbnQ4PgogICAgZXh0cmFjdCAyIDAKICAgIHN3YXAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMTUKICAgIC8vIGxvZ2dlZEFzc2VydChoYXNoICE9PSBvcC5iemVybygzMikudG9GaXhlZCh7IGxlbmd0aDogMzIgfSkgJiYgQnl0ZXModXJpKS5sZW5ndGggPiAwLCBlcnJCYWRBcmd1bWVudCkKICAgIGludGNfMiAvLyAzMgogICAgYnplcm8KICAgICE9CiAgICBieiBwcm9wb3NlRGVzaWduX2Jvb2xfZmFsc2VANAogICAgZHVwCiAgICBsZW4KICAgIGJ6IHByb3Bvc2VEZXNpZ25fYm9vbF9mYWxzZUA0CiAgICBpbnRjXzEgLy8gMQoKcHJvcG9zZURlc2lnbl9ib29sX21lcmdlQDU6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTE1CiAgICAvLyBsb2dnZWRBc3NlcnQoaGFzaCAhPT0gb3AuYnplcm8oMzIpLnRvRml4ZWQoeyBsZW5ndGg6IDMyIH0pICYmIEJ5dGVzKHVyaSkubGVuZ3RoID4gMCwgZXJyQmFkQXJndW1lbnQpCiAgICBibnogcHJvcG9zZURlc2lnbl9hZnRlcl9hc3NlcnRANwogICAgYnl0ZWMgMTMgLy8gIkVSUjplcnJCZ0JhIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnQmEKCnByb3Bvc2VEZXNpZ25fYWZ0ZXJfYXNzZXJ0QDc6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTE2CiAgICAvLyBsb2dnZWRBc3NlcnQoQnl0ZXModXJpKS5sZW5ndGggPD0gTWF4SXNzdWVyVXJpQnl0ZXMsIGVyclRvb0xhcmdlKQogICAgZHVwCiAgICBsZW4KICAgIGR1cAogICAgaW50YyA0IC8vIDI1NgogICAgPD0KICAgIGJueiBwcm9wb3NlRGVzaWduX2FmdGVyX2Fzc2VydEA5CiAgICBieXRlYyAxNCAvLyAiRVJSOmVyckJnVGwiCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyQmdUbAoKcHJvcG9zZURlc2lnbl9hZnRlcl9hc3NlcnRAOToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo2NgogICAgLy8gZGVzaWducyA9IEJveE1hcDxieXRlczwzMj4sIERlc2lnbkluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4RGVzaWducyB9KQogICAgYnl0ZWMgNCAvLyAiZCIKICAgIGRpZyAzCiAgICBjb25jYXQKICAgIGR1cAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjExNwogICAgLy8gbG9nZ2VkQXNzZXJ0KCF0aGlzLmRlc2lnbnMoaGFzaCkuZXhpc3RzLCBlcnJEZXNpZ25FeGlzdHMpCiAgICBib3hfbGVuCiAgICBidXJ5IDEKICAgIGJ6IHByb3Bvc2VEZXNpZ25fYWZ0ZXJfYXNzZXJ0QDExCiAgICBwdXNoYnl0ZXMgIkVSUjplcnJCZ0RlIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnRGUKCnByb3Bvc2VEZXNpZ25fYWZ0ZXJfYXNzZXJ0QDExOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIzMgogICAgLy8gcmV0dXJuIEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzLm1pbkJhbGFuY2UKICAgIGdsb2JhbCBDdXJyZW50QXBwbGljYXRpb25BZGRyZXNzCiAgICBhY2N0X3BhcmFtc19nZXQgQWNjdE1pbkJhbGFuY2UKICAgIHN3YXAKICAgIGJ1cnkgNwogICAgYXNzZXJ0IC8vIGFjY291bnQgZnVuZGVkCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTE5CiAgICAvLyB0aGlzLmRlc2lnbnMoaGFzaCkudmFsdWUgPSB7IGlzc3VlcjogVHhuLnNlbmRlciwgYXBwcm92ZWQ6IGZhbHNlLCB1cmkgfQogICAgdHhuIFNlbmRlcgogICAgdW5jb3ZlciAyCiAgICBpdG9iCiAgICBleHRyYWN0IDYgMgogICAgdW5jb3ZlciAzCiAgICBjb25jYXQKICAgIHN3YXAKICAgIHB1c2hieXRlcyAweDAwMDAyMwogICAgY29uY2F0CiAgICBzd2FwCiAgICBjb25jYXQKICAgIHN3YXAKICAgIGR1cAogICAgYm94X2RlbAogICAgcG9wCiAgICBzd2FwCiAgICBib3hfcHV0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTIxCiAgICAvLyBwYXltZW50LnJlY2VpdmVyID09PSBHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcyAmJiBwYXltZW50LmFtb3VudCA9PT0gdGhpcy5hcHBNaW5CYWxhbmNlKCkgLSBiZWZvcmUsCiAgICBkaWcgMQogICAgZ3R4bnMgUmVjZWl2ZXIKICAgIGdsb2JhbCBDdXJyZW50QXBwbGljYXRpb25BZGRyZXNzCiAgICA9PQogICAgYnogcHJvcG9zZURlc2lnbl9ib29sX2ZhbHNlQDE0CiAgICBkaWcgMQogICAgZ3R4bnMgQW1vdW50CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjMyCiAgICAvLyByZXR1cm4gR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MubWluQmFsYW5jZQogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0TWluQmFsYW5jZQogICAgYXNzZXJ0IC8vIGFjY291bnQgZnVuZGVkCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTIxCiAgICAvLyBwYXltZW50LnJlY2VpdmVyID09PSBHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcyAmJiBwYXltZW50LmFtb3VudCA9PT0gdGhpcy5hcHBNaW5CYWxhbmNlKCkgLSBiZWZvcmUsCiAgICBkaWcgNAogICAgLQogICAgPT0KICAgIGJ6IHByb3Bvc2VEZXNpZ25fYm9vbF9mYWxzZUAxNAogICAgaW50Y18xIC8vIDEKCnByb3Bvc2VEZXNpZ25fYm9vbF9tZXJnZUAxNToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMjAtMTIzCiAgICAvLyBsb2dnZWRBc3NlcnQoCiAgICAvLyAgIHBheW1lbnQucmVjZWl2ZXIgPT09IEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzICYmIHBheW1lbnQuYW1vdW50ID09PSB0aGlzLmFwcE1pbkJhbGFuY2UoKSAtIGJlZm9yZSwKICAgIC8vICAgZXJyQmFkUGF5bWVudCwKICAgIC8vICkKICAgIGJueiBwcm9wb3NlRGVzaWduX2FmdGVyX2Fzc2VydEAxNwogICAgYnl0ZWMgNSAvLyAiRVJSOmVyckJnQnAiCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyQmdCcAoKcHJvcG9zZURlc2lnbl9hZnRlcl9hc3NlcnRAMTc6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTI0CiAgICAvLyBlbWl0PERlc2lnbkNoYW5nZWQ+KHsgaGFzaCwgaXNzdWVyOiBUeG4uc2VuZGVyLCBhcHByb3ZlZDogZmFsc2UsIGV4aXN0czogdHJ1ZSB9KQogICAgdHhuIFNlbmRlcgogICAgY29uY2F0CiAgICBwdXNoYnl0ZXMgMHg0MAogICAgY29uY2F0CiAgICBieXRlYyAxMCAvLyBtZXRob2QgIkRlc2lnbkNoYW5nZWQoYnl0ZVszMl0sYWRkcmVzcyxib29sLGJvb2wpIgogICAgc3dhcAogICAgY29uY2F0CiAgICBsb2cKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMTMKICAgIC8vIEBhYmltZXRob2QoKQogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKcHJvcG9zZURlc2lnbl9ib29sX2ZhbHNlQDE0OgogICAgaW50Y18wIC8vIDAKICAgIGIgcHJvcG9zZURlc2lnbl9ib29sX21lcmdlQDE1Cgpwcm9wb3NlRGVzaWduX2Jvb2xfZmFsc2VANDoKICAgIGludGNfMCAvLyAwCiAgICBiIHByb3Bvc2VEZXNpZ25fYm9vbF9tZXJnZUA1CgoKLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjpCYWRnZVJlZ2lzdHJ5LnJlbW92ZURlc2lnbltyb3V0aW5nXSgpIC0+IHZvaWQ6CnJlbW92ZURlc2lnbjoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMjgKICAgIC8vIEBhYmltZXRob2QoKQogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMQogICAgZHVwbiAyCiAgICBsZW4KICAgIGludGNfMiAvLyAzMgogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC5zdGF0aWNfYXJyYXk8YXJjNC51aW50OCwgMzI+CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6NjYKICAgIC8vIGRlc2lnbnMgPSBCb3hNYXA8Ynl0ZXM8MzI+LCBEZXNpZ25JbmZvPih7IGtleVByZWZpeDogQmFkZ2VSZWdpc3RyeUJveFByZWZpeERlc2lnbnMgfSkKICAgIGJ5dGVjIDQgLy8gImQiCiAgICBzd2FwCiAgICBjb25jYXQKICAgIGR1cAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjEzMAogICAgLy8gbG9nZ2VkQXNzZXJ0KHRoaXMuZGVzaWducyhoYXNoKS5leGlzdHMsIGVyck5vRGVzaWduKQogICAgYm94X2xlbgogICAgYnVyeSAxCiAgICBibnogcmVtb3ZlRGVzaWduX2FmdGVyX2Fzc2VydEAzCiAgICBieXRlYyAxMSAvLyAiRVJSOmVyckJnTmQiCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyQmdOZAoKcmVtb3ZlRGVzaWduX2FmdGVyX2Fzc2VydEAzOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjEzMQogICAgLy8gbG9nZ2VkQXNzZXJ0KHRoaXMuZGVzaWducyhoYXNoKS52YWx1ZS5pc3N1ZXIgPT09IFR4bi5zZW5kZXIsIGVyck5vdElzc3VlcikKICAgIGR1cAogICAgaW50Y18wIC8vIDAKICAgIGludGNfMiAvLyAzMgogICAgYm94X2V4dHJhY3QgLy8gb24gZXJyb3I6IGluZGV4IG91dCBvZiBib3VuZHMKICAgIHR4biBTZW5kZXIKICAgID09CiAgICBibnogcmVtb3ZlRGVzaWduX2FmdGVyX2Fzc2VydEA1CiAgICBwdXNoYnl0ZXMgIkVSUjplcnJCZ05pIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnTmkKCnJlbW92ZURlc2lnbl9hZnRlcl9hc3NlcnRANToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMzIKICAgIC8vIHJldHVybiBHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcy5taW5CYWxhbmNlCiAgICBnbG9iYWwgQ3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcwogICAgYWNjdF9wYXJhbXNfZ2V0IEFjY3RNaW5CYWxhbmNlCiAgICBhc3NlcnQgLy8gYWNjb3VudCBmdW5kZWQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMzMKICAgIC8vIHRoaXMuZGVzaWducyhoYXNoKS5kZWxldGUoKQogICAgc3dhcAogICAgYm94X2RlbAogICAgcG9wCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjMyCiAgICAvLyByZXR1cm4gR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MubWluQmFsYW5jZQogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0TWluQmFsYW5jZQogICAgYXNzZXJ0IC8vIGFjY291bnQgZnVuZGVkCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTM0CiAgICAvLyBjb25zdCByZWZ1bmQ6IHVpbnQ2NCA9IGJlZm9yZSAtIHRoaXMuYXBwTWluQmFsYW5jZSgpCiAgICAtCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTM1CiAgICAvLyB0aGlzLnJlZnVuZChUeG4uc2VuZGVyLCByZWZ1bmQpCiAgICB0eG4gU2VuZGVyCiAgICBkaWcgMQogICAgY2FsbHN1YiByZWZ1bmQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMzYKICAgIC8vIGVtaXQ8RGVzaWduQ2hhbmdlZD4oeyBoYXNoLCBpc3N1ZXI6IFR4bi5zZW5kZXIsIGFwcHJvdmVkOiBmYWxzZSwgZXhpc3RzOiBmYWxzZSB9KQogICAgdHhuIFNlbmRlcgogICAgdW5jb3ZlciAyCiAgICBzd2FwCiAgICBjb25jYXQKICAgIGJ5dGVjXzMgLy8gMHgwMAogICAgY29uY2F0CiAgICBieXRlYyAxMCAvLyBtZXRob2QgIkRlc2lnbkNoYW5nZWQoYnl0ZVszMl0sYWRkcmVzcyxib29sLGJvb2wpIgogICAgc3dhcAogICAgY29uY2F0CiAgICBsb2cKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxMjgKICAgIC8vIEBhYmltZXRob2QoKQogICAgaXRvYgogICAgYnl0ZWNfMSAvLyAweDE1MWY3Yzc1CiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5zZXREZXNpZ25BcHByb3ZlZFtyb3V0aW5nXSgpIC0+IHZvaWQ6CnNldERlc2lnbkFwcHJvdmVkOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE0MwogICAgLy8gQGFiaW1ldGhvZCgpCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18yIC8vIDMyCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnN0YXRpY19hcnJheTxhcmM0LnVpbnQ4LCAzMj4KICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDIKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzEgLy8gMQogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC5ib29sCiAgICBpbnRjXzAgLy8gMAogICAgZ2V0Yml0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTQ1CiAgICAvLyBsb2dnZWRBc3NlcnQoVHhuLnNlbmRlciA9PT0gdGhpcy5nZXRBa2l0YURBT1dhbGxldCgpLmFkZHJlc3MsIGVyck5vdEFraXRhRGFvKQogICAgdHhuIFNlbmRlcgogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE5CiAgICAvLyBjb25zdCBbd2FsbGV0SURdID0gb3AuQXBwR2xvYmFsLmdldEV4VWludDY0KHRoaXMuYWtpdGFEQU8udmFsdWUsIEJ5dGVzKEFraXRhREFPR2xvYmFsU3RhdGVLZXlzV2FsbGV0KSkKICAgIGludGNfMCAvLyAwCiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MTYKICAgIC8vIGFraXRhREFPID0gR2xvYmFsU3RhdGU8QXBwbGljYXRpb24+KHsga2V5OiBHbG9iYWxTdGF0ZUtleUFraXRhREFPIH0pCiAgICBieXRlY18yIC8vICJha2l0YV9kYW8iCiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MTkKICAgIC8vIGNvbnN0IFt3YWxsZXRJRF0gPSBvcC5BcHBHbG9iYWwuZ2V0RXhVaW50NjQodGhpcy5ha2l0YURBTy52YWx1ZSwgQnl0ZXMoQWtpdGFEQU9HbG9iYWxTdGF0ZUtleXNXYWxsZXQpKQogICAgYXBwX2dsb2JhbF9nZXRfZXgKICAgIGFzc2VydCAvLyBjaGVjayBHbG9iYWxTdGF0ZSBleGlzdHMKICAgIGJ5dGVjIDYgLy8gIndhbGxldCIKICAgIGFwcF9nbG9iYWxfZ2V0X2V4CiAgICBwb3AKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNDUKICAgIC8vIGxvZ2dlZEFzc2VydChUeG4uc2VuZGVyID09PSB0aGlzLmdldEFraXRhREFPV2FsbGV0KCkuYWRkcmVzcywgZXJyTm90QWtpdGFEYW8pCiAgICBhcHBfcGFyYW1zX2dldCBBcHBBZGRyZXNzCiAgICBhc3NlcnQgLy8gYXBwbGljYXRpb24gZXhpc3RzCiAgICA9PQogICAgYm56IHNldERlc2lnbkFwcHJvdmVkX2FmdGVyX2Fzc2VydEAzCiAgICBieXRlYyA3IC8vICJFUlI6ZXJyTmRhbyIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJOZGFvCgpzZXREZXNpZ25BcHByb3ZlZF9hZnRlcl9hc3NlcnRAMzoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo2NgogICAgLy8gZGVzaWducyA9IEJveE1hcDxieXRlczwzMj4sIERlc2lnbkluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4RGVzaWducyB9KQogICAgYnl0ZWMgNCAvLyAiZCIKICAgIGRpZyAyCiAgICBjb25jYXQKICAgIGR1cAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE0NgogICAgLy8gbG9nZ2VkQXNzZXJ0KHRoaXMuZGVzaWducyhoYXNoKS5leGlzdHMsIGVyck5vRGVzaWduKQogICAgYm94X2xlbgogICAgYnVyeSAxCiAgICBibnogc2V0RGVzaWduQXBwcm92ZWRfYWZ0ZXJfYXNzZXJ0QDUKICAgIGJ5dGVjIDExIC8vICJFUlI6ZXJyQmdOZCIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ05kCgpzZXREZXNpZ25BcHByb3ZlZF9hZnRlcl9hc3NlcnRANToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNDcKICAgIC8vIGNvbnN0IGluZm8gPSBjbG9uZSh0aGlzLmRlc2lnbnMoaGFzaCkudmFsdWUpCiAgICBkdXAKICAgIGJveF9nZXQKICAgIGFzc2VydCAvLyBCb3ggbXVzdCBoYXZlIHZhbHVlCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTQ4CiAgICAvLyBpbmZvLmFwcHJvdmVkID0gYXBwcm92ZWQKICAgIGludGMgNCAvLyAyNTYKICAgIHVuY292ZXIgMwogICAgZHVwCiAgICBjb3ZlciAzCiAgICBzZXRiaXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNDgtMTQ5CiAgICAvLyBpbmZvLmFwcHJvdmVkID0gYXBwcm92ZWQKICAgIC8vIHRoaXMuZGVzaWducyhoYXNoKS52YWx1ZSA9IGNsb25lKGluZm8pCiAgICBkaWcgMgogICAgaW50Y18yIC8vIDMyCiAgICBpbnRjXzEgLy8gMQogICAgYm94X2V4dHJhY3QKICAgIGludGNfMCAvLyAwCiAgICBkaWcgMwogICAgc2V0Yml0CiAgICB1bmNvdmVyIDMKICAgIGludGNfMiAvLyAzMgogICAgdW5jb3ZlciAyCiAgICBib3hfcmVwbGFjZSAvLyBvbiBlcnJvcjogaW5kZXggb3V0IG9mIGJvdW5kcwogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE1MAogICAgLy8gZW1pdDxEZXNpZ25DaGFuZ2VkPih7IGhhc2gsIGlzc3VlcjogaW5mby5pc3N1ZXIsIGFwcHJvdmVkLCBleGlzdHM6IHRydWUgfSkKICAgIGV4dHJhY3QgMCAzMgogICAgdW5jb3ZlciAyCiAgICBzd2FwCiAgICBjb25jYXQKICAgIGJ5dGVjXzMgLy8gMHgwMAogICAgaW50Y18wIC8vIDAKICAgIHVuY292ZXIgMwogICAgc2V0Yml0CiAgICBpbnRjXzEgLy8gMQogICAgZHVwCiAgICBzZXRiaXQKICAgIGNvbmNhdAogICAgYnl0ZWMgMTAgLy8gbWV0aG9kICJEZXNpZ25DaGFuZ2VkKGJ5dGVbMzJdLGFkZHJlc3MsYm9vbCxib29sKSIKICAgIHN3YXAKICAgIGNvbmNhdAogICAgbG9nCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTQzCiAgICAvLyBAYWJpbWV0aG9kKCkKICAgIGludGNfMSAvLyAxCiAgICByZXR1cm4KCgovLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6OkJhZGdlUmVnaXN0cnkuc2V0TGlzdGVkW3JvdXRpbmddKCkgLT4gdm9pZDoKc2V0TGlzdGVkOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE1NAogICAgLy8gQGFiaW1ldGhvZCgpCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18yIC8vIDMyCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnN0YXRpY19hcnJheTxhcmM0LnVpbnQ4LCAzMj4KICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDIKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzEgLy8gMQogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC5ib29sCiAgICBpbnRjXzAgLy8gMAogICAgZ2V0Yml0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTU2CiAgICAvLyBsb2dnZWRBc3NlcnQoVHhuLnNlbmRlciA9PT0gdGhpcy5nZXRBa2l0YURBT1dhbGxldCgpLmFkZHJlc3MsIGVyck5vdEFraXRhRGFvKQogICAgdHhuIFNlbmRlcgogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE5CiAgICAvLyBjb25zdCBbd2FsbGV0SURdID0gb3AuQXBwR2xvYmFsLmdldEV4VWludDY0KHRoaXMuYWtpdGFEQU8udmFsdWUsIEJ5dGVzKEFraXRhREFPR2xvYmFsU3RhdGVLZXlzV2FsbGV0KSkKICAgIGludGNfMCAvLyAwCiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MTYKICAgIC8vIGFraXRhREFPID0gR2xvYmFsU3RhdGU8QXBwbGljYXRpb24+KHsga2V5OiBHbG9iYWxTdGF0ZUtleUFraXRhREFPIH0pCiAgICBieXRlY18yIC8vICJha2l0YV9kYW8iCiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MTkKICAgIC8vIGNvbnN0IFt3YWxsZXRJRF0gPSBvcC5BcHBHbG9iYWwuZ2V0RXhVaW50NjQodGhpcy5ha2l0YURBTy52YWx1ZSwgQnl0ZXMoQWtpdGFEQU9HbG9iYWxTdGF0ZUtleXNXYWxsZXQpKQogICAgYXBwX2dsb2JhbF9nZXRfZXgKICAgIGFzc2VydCAvLyBjaGVjayBHbG9iYWxTdGF0ZSBleGlzdHMKICAgIGJ5dGVjIDYgLy8gIndhbGxldCIKICAgIGFwcF9nbG9iYWxfZ2V0X2V4CiAgICBwb3AKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNTYKICAgIC8vIGxvZ2dlZEFzc2VydChUeG4uc2VuZGVyID09PSB0aGlzLmdldEFraXRhREFPV2FsbGV0KCkuYWRkcmVzcywgZXJyTm90QWtpdGFEYW8pCiAgICBhcHBfcGFyYW1zX2dldCBBcHBBZGRyZXNzCiAgICBhc3NlcnQgLy8gYXBwbGljYXRpb24gZXhpc3RzCiAgICA9PQogICAgYm56IHNldExpc3RlZF9hZnRlcl9hc3NlcnRAMwogICAgYnl0ZWMgNyAvLyAiRVJSOmVyck5kYW8iCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyTmRhbwoKc2V0TGlzdGVkX2FmdGVyX2Fzc2VydEAzOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjY1CiAgICAvLyBpc3N1ZXJzID0gQm94TWFwPEFjY291bnQsIElzc3VlckluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4SXNzdWVycyB9KQogICAgYnl0ZWNfMCAvLyAiaSIKICAgIGRpZyAyCiAgICBjb25jYXQKICAgIGR1cAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE1NwogICAgLy8gbG9nZ2VkQXNzZXJ0KHRoaXMuaXNzdWVycyhpc3N1ZXIpLmV4aXN0cywgZXJyTm9Jc3N1ZXIpCiAgICBib3hfbGVuCiAgICBidXJ5IDEKICAgIGJueiBzZXRMaXN0ZWRfYWZ0ZXJfYXNzZXJ0QDUKICAgIGJ5dGVjIDkgLy8gIkVSUjplcnJCZ05vIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnTm8KCnNldExpc3RlZF9hZnRlcl9hc3NlcnRANToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNTgKICAgIC8vIGNvbnN0IGluZm8gPSBjbG9uZSh0aGlzLmlzc3VlcnMoaXNzdWVyKS52YWx1ZSkKICAgIGR1cAogICAgYm94X2dldAogICAgYXNzZXJ0IC8vIEJveCBtdXN0IGhhdmUgdmFsdWUKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNTkKICAgIC8vIGluZm8ubGlzdGVkID0gbGlzdGVkCiAgICBwdXNoaW50IDY0CiAgICB1bmNvdmVyIDMKICAgIGR1cAogICAgY292ZXIgMwogICAgc2V0Yml0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTU5LTE2MAogICAgLy8gaW5mby5saXN0ZWQgPSBsaXN0ZWQKICAgIC8vIHRoaXMuaXNzdWVycyhpc3N1ZXIpLnZhbHVlID0gY2xvbmUoaW5mbykKICAgIGRpZyAyCiAgICBwdXNoaW50IDgKICAgIGludGNfMSAvLyAxCiAgICBib3hfZXh0cmFjdAogICAgaW50Y18wIC8vIDAKICAgIGRpZyAzCiAgICBzZXRiaXQKICAgIHVuY292ZXIgMwogICAgcHVzaGludCA4CiAgICB1bmNvdmVyIDIKICAgIGJveF9yZXBsYWNlIC8vIG9uIGVycm9yOiBpbmRleCBvdXQgb2YgYm91bmRzCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTYxCiAgICAvLyBlbWl0PElzc3VlckNoYW5nZWQ+KHsgaXNzdWVyLCBhcHA6IGluZm8uYXBwLCBsaXN0ZWQsIGV4aXN0czogdHJ1ZSB9KQogICAgZXh0cmFjdCAwIDgKICAgIHVuY292ZXIgMgogICAgc3dhcAogICAgY29uY2F0CiAgICBieXRlY18zIC8vIDB4MDAKICAgIGludGNfMCAvLyAwCiAgICB1bmNvdmVyIDMKICAgIHNldGJpdAogICAgaW50Y18xIC8vIDEKICAgIGR1cAogICAgc2V0Yml0CiAgICBjb25jYXQKICAgIGJ5dGVjIDggLy8gbWV0aG9kICJJc3N1ZXJDaGFuZ2VkKGFkZHJlc3MsdWludDY0LGJvb2wsYm9vbCkiCiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE1NAogICAgLy8gQGFiaW1ldGhvZCgpCiAgICBpbnRjXzEgLy8gMQogICAgcmV0dXJuCgoKLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjpCYWRnZVJlZ2lzdHJ5Lmlzc3VlckNvc3Rbcm91dGluZ10oKSAtPiB2b2lkOgppc3N1ZXJDb3N0OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE3MAogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18yIC8vIDMyCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnN0YXRpY19hcnJheTxhcmM0LnVpbnQ4LCAzMj4KICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDIKICAgIGR1cAogICAgaW50Y18wIC8vIDAKICAgIGV4dHJhY3RfdWludDE2IC8vIG9uIGVycm9yOiBpbnZhbGlkIGFycmF5IGxlbmd0aCBoZWFkZXIKICAgIGludGNfMyAvLyAyCiAgICArCiAgICBkaWcgMQogICAgbGVuCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LmR5bmFtaWNfYXJyYXk8YXJjNC51aW50OD4KICAgIGV4dHJhY3QgMiAwCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAzCiAgICBkdXAKICAgIGludGNfMCAvLyAwCiAgICBleHRyYWN0X3VpbnQxNiAvLyBvbiBlcnJvcjogaW52YWxpZCBhcnJheSBsZW5ndGggaGVhZGVyCiAgICBpbnRjXzMgLy8gMgogICAgKwogICAgZGlnIDEKICAgIGxlbgogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC5keW5hbWljX2FycmF5PGFyYzQudWludDg+CiAgICBleHRyYWN0IDIgMAogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgNAogICAgZHVwCiAgICBpbnRjXzAgLy8gMAogICAgZXh0cmFjdF91aW50MTYgLy8gb24gZXJyb3I6IGludmFsaWQgYXJyYXkgbGVuZ3RoIGhlYWRlcgogICAgaW50Y18zIC8vIDIKICAgICsKICAgIGRpZyAxCiAgICBsZW4KICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuZHluYW1pY19hcnJheTxhcmM0LnVpbnQ4PgogICAgZXh0cmFjdCAyIDAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNzIKICAgIC8vIGNvbnN0IG5leHQ6IHVpbnQ2NCA9IHRoaXMuYm94TWJyKGVuY29kZUFyYzQodGhpcy5wcm9maWxlKG5hbWUsIGltYWdlLCBjcml0ZXJpYSkpLmxlbmd0aCkKICAgIGNhbGxzdWIgcHJvZmlsZQogICAgbGVuCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjI4CiAgICAvLyByZXR1cm4gQm94RmxhdE1iciArIEJveEJ5dGVNYnIgKiAoSXNzdWVyS2V5Qnl0ZXMgKyB2YWx1ZUJ5dGVzKQogICAgcHVzaGludCAzMwogICAgKwogICAgaW50YyA1IC8vIDQwMAogICAgKgogICAgaW50YyA2IC8vIDI1MDAKICAgICsKICAgIHN3YXAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo2NQogICAgLy8gaXNzdWVycyA9IEJveE1hcDxBY2NvdW50LCBJc3N1ZXJJbmZvPih7IGtleVByZWZpeDogQmFkZ2VSZWdpc3RyeUJveFByZWZpeElzc3VlcnMgfSkKICAgIGJ5dGVjXzAgLy8gImkiCiAgICBzd2FwCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNzMKICAgIC8vIGNvbnN0IFtsZW5ndGgsIGV4aXN0c10gPSBvcC5Cb3gubGVuZ3RoKHRoaXMuaXNzdWVycyhpc3N1ZXIpLmtleSkKICAgIGJveF9sZW4KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNzQKICAgIC8vIGNvbnN0IHN0b3JlZDogdWludDY0ID0gZXhpc3RzID8gdGhpcy5ib3hNYnIobGVuZ3RoKSA6IDAKICAgIGJ6IGlzc3VlckNvc3RfdGVybmFyeV9mYWxzZUAzCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjI4CiAgICAvLyByZXR1cm4gQm94RmxhdE1iciArIEJveEJ5dGVNYnIgKiAoSXNzdWVyS2V5Qnl0ZXMgKyB2YWx1ZUJ5dGVzKQogICAgcHVzaGludCAzMwogICAgKwogICAgaW50YyA1IC8vIDQwMAogICAgKgogICAgaW50YyA2IC8vIDI1MDAKICAgICsKICAgIHN3YXAKCmlzc3VlckNvc3RfdGVybmFyeV9tZXJnZUA0OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE3NQogICAgLy8gcmV0dXJuIG5leHQgPiBzdG9yZWQgPyBuZXh0IC0gc3RvcmVkIDogMAogICAgZHVwCiAgICBkaWcgMgogICAgPgogICAgYnogaXNzdWVyQ29zdF90ZXJuYXJ5X2ZhbHNlQDYKICAgIHN3YXAKICAgIC0KCmlzc3VlckNvc3RfdGVybmFyeV9tZXJnZUA3OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE3MAogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICBpdG9iCiAgICBieXRlY18xIC8vIDB4MTUxZjdjNzUKICAgIHN3YXAKICAgIGNvbmNhdAogICAgbG9nCiAgICBpbnRjXzEgLy8gMQogICAgcmV0dXJuCgppc3N1ZXJDb3N0X3Rlcm5hcnlfZmFsc2VANjoKICAgIHBvcG4gMgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE3NQogICAgLy8gcmV0dXJuIG5leHQgPiBzdG9yZWQgPyBuZXh0IC0gc3RvcmVkIDogMAogICAgaW50Y18wIC8vIDAKICAgIGIgaXNzdWVyQ29zdF90ZXJuYXJ5X21lcmdlQDcKCmlzc3VlckNvc3RfdGVybmFyeV9mYWxzZUAzOgogICAgcG9wCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTc0CiAgICAvLyBjb25zdCBzdG9yZWQ6IHVpbnQ2NCA9IGV4aXN0cyA/IHRoaXMuYm94TWJyKGxlbmd0aCkgOiAwCiAgICBpbnRjXzAgLy8gMAogICAgc3dhcAogICAgYiBpc3N1ZXJDb3N0X3Rlcm5hcnlfbWVyZ2VANAoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5kZXNpZ25Db3N0W3JvdXRpbmddKCkgLT4gdm9pZDoKZGVzaWduQ29zdDoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNzkKICAgIC8vIEBhYmltZXRob2QoeyByZWFkb25seTogdHJ1ZSB9KQogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMQogICAgZHVwCiAgICBpbnRjXzAgLy8gMAogICAgZXh0cmFjdF91aW50MTYgLy8gb24gZXJyb3I6IGludmFsaWQgYXJyYXkgbGVuZ3RoIGhlYWRlcgogICAgaW50Y18zIC8vIDIKICAgICsKICAgIGRpZyAxCiAgICBsZW4KICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuZHluYW1pY19hcnJheTxhcmM0LnVpbnQ4PgogICAgZXh0cmFjdCAyIDAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxODEKICAgIC8vIGNvbnN0IHZhbHVlOiBEZXNpZ25JbmZvID0geyBpc3N1ZXI6IEdsb2JhbC56ZXJvQWRkcmVzcywgYXBwcm92ZWQ6IGZhbHNlLCB1cmkgfQogICAgZHVwCiAgICBsZW4KICAgIGl0b2IKICAgIGV4dHJhY3QgNiAyCiAgICBzd2FwCiAgICBjb25jYXQKICAgIHB1c2hieXRlcyBiYXNlMzIoQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQkQpCiAgICBzd2FwCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxODIKICAgIC8vIHJldHVybiBCb3hGbGF0TWJyICsgQm94Qnl0ZU1iciAqIChEZXNpZ25LZXlCeXRlcyArIGVuY29kZUFyYzQodmFsdWUpLmxlbmd0aCkKICAgIGxlbgogICAgcHVzaGludCAzMwogICAgKwogICAgaW50YyA1IC8vIDQwMAogICAgKgogICAgaW50YyA2IC8vIDI1MDAKICAgICsKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxNzkKICAgIC8vIEBhYmltZXRob2QoeyByZWFkb25seTogdHJ1ZSB9KQogICAgaXRvYgogICAgYnl0ZWNfMSAvLyAweDE1MWY3Yzc1CiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5pc0FwcHJvdmVkRGVzaWduW3JvdXRpbmddKCkgLT4gdm9pZDoKaXNBcHByb3ZlZERlc2lnbjoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxODYKICAgIC8vIEBhYmltZXRob2QoeyByZWFkb25seTogdHJ1ZSB9KQogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMQogICAgZHVwCiAgICBsZW4KICAgIGludGNfMiAvLyAzMgogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC5zdGF0aWNfYXJyYXk8YXJjNC51aW50OCwgMzI+CiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAyCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18yIC8vIDMyCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnN0YXRpY19hcnJheTxhcmM0LnVpbnQ4LCAzMj4KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo2NgogICAgLy8gZGVzaWducyA9IEJveE1hcDxieXRlczwzMj4sIERlc2lnbkluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4RGVzaWducyB9KQogICAgYnl0ZWMgNCAvLyAiZCIKICAgIHN3YXAKICAgIGNvbmNhdAogICAgZHVwCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTg4CiAgICAvLyBpZiAoIXRoaXMuZGVzaWducyhoYXNoKS5leGlzdHMpIHJldHVybiBmYWxzZQogICAgYm94X2xlbgogICAgYnVyeSAxCiAgICBibnogaXNBcHByb3ZlZERlc2lnbl9hZnRlcl9pZl9lbHNlQDMKICAgIGludGNfMCAvLyAwCgppc0FwcHJvdmVkRGVzaWduX2FmdGVyX2lubGluZWRfc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjpCYWRnZVJlZ2lzdHJ5LmlzQXBwcm92ZWREZXNpZ25AODoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxODYKICAgIC8vIEBhYmltZXRob2QoeyByZWFkb25seTogdHJ1ZSB9KQogICAgYnl0ZWNfMyAvLyAweDAwCiAgICBpbnRjXzAgLy8gMAogICAgdW5jb3ZlciAyCiAgICBzZXRiaXQKICAgIGJ5dGVjXzEgLy8gMHgxNTFmN2M3NQogICAgc3dhcAogICAgY29uY2F0CiAgICBsb2cKICAgIGludGNfMSAvLyAxCiAgICByZXR1cm4KCmlzQXBwcm92ZWREZXNpZ25fYWZ0ZXJfaWZfZWxzZUAzOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE4OS0xOTAKICAgIC8vIGNvbnN0IGluZm8gPSBjbG9uZSh0aGlzLmRlc2lnbnMoaGFzaCkudmFsdWUpCiAgICAvLyByZXR1cm4gaW5mby5hcHByb3ZlZCAmJiBpbmZvLmlzc3VlciA9PT0gaXNzdWVyCiAgICBkdXAKICAgIGludGNfMiAvLyAzMgogICAgaW50Y18xIC8vIDEKICAgIGJveF9leHRyYWN0IC8vIG9uIGVycm9yOiBpbmRleCBvdXQgb2YgYm91bmRzCiAgICBpbnRjXzAgLy8gMAogICAgZ2V0Yml0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTkwCiAgICAvLyByZXR1cm4gaW5mby5hcHByb3ZlZCAmJiBpbmZvLmlzc3VlciA9PT0gaXNzdWVyCiAgICBieiBpc0FwcHJvdmVkRGVzaWduX2Jvb2xfZmFsc2VANgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE4OS0xOTAKICAgIC8vIGNvbnN0IGluZm8gPSBjbG9uZSh0aGlzLmRlc2lnbnMoaGFzaCkudmFsdWUpCiAgICAvLyByZXR1cm4gaW5mby5hcHByb3ZlZCAmJiBpbmZvLmlzc3VlciA9PT0gaXNzdWVyCiAgICBkdXAKICAgIGludGNfMCAvLyAwCiAgICBpbnRjXzIgLy8gMzIKICAgIGJveF9leHRyYWN0IC8vIG9uIGVycm9yOiBpbmRleCBvdXQgb2YgYm91bmRzCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTkwCiAgICAvLyByZXR1cm4gaW5mby5hcHByb3ZlZCAmJiBpbmZvLmlzc3VlciA9PT0gaXNzdWVyCiAgICBkaWcgMgogICAgPT0KICAgIGJ6IGlzQXBwcm92ZWREZXNpZ25fYm9vbF9mYWxzZUA2CiAgICBpbnRjXzEgLy8gMQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE4NgogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICBiIGlzQXBwcm92ZWREZXNpZ25fYWZ0ZXJfaW5saW5lZF9zbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6OkJhZGdlUmVnaXN0cnkuaXNBcHByb3ZlZERlc2lnbkA4Cgppc0FwcHJvdmVkRGVzaWduX2Jvb2xfZmFsc2VANjoKICAgIGludGNfMCAvLyAwCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTg2CiAgICAvLyBAYWJpbWV0aG9kKHsgcmVhZG9ubHk6IHRydWUgfSkKICAgIGIgaXNBcHByb3ZlZERlc2lnbl9hZnRlcl9pbmxpbmVkX3NtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5pc0FwcHJvdmVkRGVzaWduQDgKCgovLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6OkJhZGdlUmVnaXN0cnkuZ2V0RGVzaWduW3JvdXRpbmddKCkgLT4gdm9pZDoKZ2V0RGVzaWduOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE5MwogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18yIC8vIDMyCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnN0YXRpY19hcnJheTxhcmM0LnVpbnQ4LCAzMj4KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo2NgogICAgLy8gZGVzaWducyA9IEJveE1hcDxieXRlczwzMj4sIERlc2lnbkluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4RGVzaWducyB9KQogICAgYnl0ZWMgNCAvLyAiZCIKICAgIHN3YXAKICAgIGNvbmNhdAogICAgZHVwCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTk1CiAgICAvLyBsb2dnZWRBc3NlcnQodGhpcy5kZXNpZ25zKGhhc2gpLmV4aXN0cywgZXJyTm9EZXNpZ24pCiAgICBib3hfbGVuCiAgICBidXJ5IDEKICAgIGJueiBnZXREZXNpZ25fYWZ0ZXJfYXNzZXJ0QDMKICAgIGJ5dGVjIDExIC8vICJFUlI6ZXJyQmdOZCIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ05kCgpnZXREZXNpZ25fYWZ0ZXJfYXNzZXJ0QDM6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MTk2CiAgICAvLyByZXR1cm4gY2xvbmUodGhpcy5kZXNpZ25zKGhhc2gpLnZhbHVlKQogICAgYm94X2dldAogICAgYXNzZXJ0IC8vIEJveCBtdXN0IGhhdmUgdmFsdWUKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoxOTMKICAgIC8vIEBhYmltZXRob2QoeyByZWFkb25seTogdHJ1ZSB9KQogICAgYnl0ZWNfMSAvLyAweDE1MWY3Yzc1CiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5pc0lzc3Vlcltyb3V0aW5nXSgpIC0+IHZvaWQ6CmlzSXNzdWVyOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE5OQogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18yIC8vIDMyCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnN0YXRpY19hcnJheTxhcmM0LnVpbnQ4LCAzMj4KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo2NQogICAgLy8gaXNzdWVycyA9IEJveE1hcDxBY2NvdW50LCBJc3N1ZXJJbmZvPih7IGtleVByZWZpeDogQmFkZ2VSZWdpc3RyeUJveFByZWZpeElzc3VlcnMgfSkKICAgIGJ5dGVjXzAgLy8gImkiCiAgICBzd2FwCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMDEKICAgIC8vIHJldHVybiB0aGlzLmlzc3VlcnMoaXNzdWVyKS5leGlzdHMKICAgIGJveF9sZW4KICAgIGJ1cnkgMQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjE5OQogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICBieXRlY18zIC8vIDB4MDAKICAgIGludGNfMCAvLyAwCiAgICB1bmNvdmVyIDIKICAgIHNldGJpdAogICAgYnl0ZWNfMSAvLyAweDE1MWY3Yzc1CiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czo6QmFkZ2VSZWdpc3RyeS5nZXRJc3N1ZXJbcm91dGluZ10oKSAtPiB2b2lkOgpnZXRJc3N1ZXI6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjA0CiAgICAvLyBAYWJpbWV0aG9kKHsgcmVhZG9ubHk6IHRydWUgfSkKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDEKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzIgLy8gMzIKICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuc3RhdGljX2FycmF5PGFyYzQudWludDgsIDMyPgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjY1CiAgICAvLyBpc3N1ZXJzID0gQm94TWFwPEFjY291bnQsIElzc3VlckluZm8+KHsga2V5UHJlZml4OiBCYWRnZVJlZ2lzdHJ5Qm94UHJlZml4SXNzdWVycyB9KQogICAgYnl0ZWNfMCAvLyAiaSIKICAgIHN3YXAKICAgIGNvbmNhdAogICAgZHVwCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjA2CiAgICAvLyBsb2dnZWRBc3NlcnQodGhpcy5pc3N1ZXJzKGlzc3VlcikuZXhpc3RzLCBlcnJOb0lzc3VlcikKICAgIGJveF9sZW4KICAgIGJ1cnkgMQogICAgYm56IGdldElzc3Vlcl9hZnRlcl9hc3NlcnRAMwogICAgYnl0ZWMgOSAvLyAiRVJSOmVyckJnTm8iCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyQmdObwoKZ2V0SXNzdWVyX2FmdGVyX2Fzc2VydEAzOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIwNwogICAgLy8gcmV0dXJuIGNsb25lKHRoaXMuaXNzdWVycyhpc3N1ZXIpLnZhbHVlKQogICAgYm94X2dldAogICAgYXNzZXJ0IC8vIEJveCBtdXN0IGhhdmUgdmFsdWUKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMDQKICAgIC8vIEBhYmltZXRob2QoeyByZWFkb25seTogdHJ1ZSB9KQogICAgYnl0ZWNfMSAvLyAweDE1MWY3Yzc1CiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgaW50Y18xIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czo6VXBncmFkZWFibGVBa2l0YUJhc2VDb250cmFjdC51cGRhdGVbcm91dGluZ10oKSAtPiB2b2lkOgp1cGRhdGU6CiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MzUKICAgIC8vIEBhYmltZXRob2QoeyBhbGxvd0FjdGlvbnM6IFsnVXBkYXRlQXBwbGljYXRpb24nXSB9KQogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMQogICAgZHVwCiAgICBpbnRjXzAgLy8gMAogICAgZXh0cmFjdF91aW50MTYgLy8gb24gZXJyb3I6IGludmFsaWQgYXJyYXkgbGVuZ3RoIGhlYWRlcgogICAgaW50Y18zIC8vIDIKICAgICsKICAgIGRpZyAxCiAgICBsZW4KICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuZHluYW1pY19hcnJheTxhcmM0LnVpbnQ4PgogICAgZXh0cmFjdCAyIDAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czozNwogICAgLy8gbG9nZ2VkQXNzZXJ0KFR4bi5zZW5kZXIgPT09IHRoaXMuZ2V0QWtpdGFEQU9XYWxsZXQoKS5hZGRyZXNzLCBlcnJOb3RBa2l0YURhbykKICAgIHR4biBTZW5kZXIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czoxOQogICAgLy8gY29uc3QgW3dhbGxldElEXSA9IG9wLkFwcEdsb2JhbC5nZXRFeFVpbnQ2NCh0aGlzLmFraXRhREFPLnZhbHVlLCBCeXRlcyhBa2l0YURBT0dsb2JhbFN0YXRlS2V5c1dhbGxldCkpCiAgICBpbnRjXzAgLy8gMAogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE2CiAgICAvLyBha2l0YURBTyA9IEdsb2JhbFN0YXRlPEFwcGxpY2F0aW9uPih7IGtleTogR2xvYmFsU3RhdGVLZXlBa2l0YURBTyB9KQogICAgYnl0ZWNfMiAvLyAiYWtpdGFfZGFvIgogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE5CiAgICAvLyBjb25zdCBbd2FsbGV0SURdID0gb3AuQXBwR2xvYmFsLmdldEV4VWludDY0KHRoaXMuYWtpdGFEQU8udmFsdWUsIEJ5dGVzKEFraXRhREFPR2xvYmFsU3RhdGVLZXlzV2FsbGV0KSkKICAgIGFwcF9nbG9iYWxfZ2V0X2V4CiAgICBhc3NlcnQgLy8gY2hlY2sgR2xvYmFsU3RhdGUgZXhpc3RzCiAgICBieXRlYyA2IC8vICJ3YWxsZXQiCiAgICBhcHBfZ2xvYmFsX2dldF9leAogICAgcG9wCiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MzcKICAgIC8vIGxvZ2dlZEFzc2VydChUeG4uc2VuZGVyID09PSB0aGlzLmdldEFraXRhREFPV2FsbGV0KCkuYWRkcmVzcywgZXJyTm90QWtpdGFEYW8pCiAgICBhcHBfcGFyYW1zX2dldCBBcHBBZGRyZXNzCiAgICBhc3NlcnQgLy8gYXBwbGljYXRpb24gZXhpc3RzCiAgICA9PQogICAgYm56IHVwZGF0ZV9hZnRlcl9hc3NlcnRAMwogICAgYnl0ZWMgNyAvLyAiRVJSOmVyck5kYW8iCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyTmRhbwoKdXBkYXRlX2FmdGVyX2Fzc2VydEAzOgogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjM4CiAgICAvLyBjb25zdCBbcGx1Z2luc10gPSBvcC5BcHBHbG9iYWwuZ2V0RXhCeXRlcyh0aGlzLmFraXRhREFPLnZhbHVlLCBCeXRlcyhBa2l0YURBT0dsb2JhbFN0YXRlS2V5c1BsdWdpbkFwcExpc3QpKQogICAgaW50Y18wIC8vIDAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czoxNgogICAgLy8gYWtpdGFEQU8gPSBHbG9iYWxTdGF0ZTxBcHBsaWNhdGlvbj4oeyBrZXk6IEdsb2JhbFN0YXRlS2V5QWtpdGFEQU8gfSkKICAgIGJ5dGVjXzIgLy8gImFraXRhX2RhbyIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czozOAogICAgLy8gY29uc3QgW3BsdWdpbnNdID0gb3AuQXBwR2xvYmFsLmdldEV4Qnl0ZXModGhpcy5ha2l0YURBTy52YWx1ZSwgQnl0ZXMoQWtpdGFEQU9HbG9iYWxTdGF0ZUtleXNQbHVnaW5BcHBMaXN0KSkKICAgIGFwcF9nbG9iYWxfZ2V0X2V4CiAgICBhc3NlcnQgLy8gY2hlY2sgR2xvYmFsU3RhdGUgZXhpc3RzCiAgICBwdXNoYnl0ZXMgInBhbCIKICAgIGFwcF9nbG9iYWxfZ2V0X2V4CiAgICBwb3AKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czozOQogICAgLy8gY29uc3QgdXBkYXRlUGx1Z2luID0gZGVjb2RlQXJjNDxQbHVnaW5BcHBMaXN0PihwbHVnaW5zKS51cGRhdGUKICAgIHB1c2hpbnQgMTYKICAgIGV4dHJhY3RfdWludDY0CiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6NDAKICAgIC8vIGxvZ2dlZEFzc2VydChHbG9iYWwuY2FsbGVyQXBwbGljYXRpb25JZCA9PT0gdXBkYXRlUGx1Z2luLCBlcnJJbnZhbGlkVXBncmFkZSkKICAgIGdsb2JhbCBDYWxsZXJBcHBsaWNhdGlvbklECiAgICA9PQogICAgYm56IHVwZGF0ZV9hZnRlcl9hc3NlcnRANQogICAgcHVzaGJ5dGVzICJFUlI6ZXJySXVwZyIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJJdXBnCgp1cGRhdGVfYWZ0ZXJfYXNzZXJ0QDU6CiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MTQKICAgIC8vIHZlcnNpb24gPSBHbG9iYWxTdGF0ZTxzdHJpbmc+KHsga2V5OiBHbG9iYWxTdGF0ZUtleVZlcnNpb24gfSkKICAgIGJ5dGVjIDEyIC8vICJ2ZXJzaW9uIgogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjQxCiAgICAvLyB0aGlzLnZlcnNpb24udmFsdWUgPSBuZXdWZXJzaW9uCiAgICBzd2FwCiAgICBhcHBfZ2xvYmFsX3B1dAogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjM1CiAgICAvLyBAYWJpbWV0aG9kKHsgYWxsb3dBY3Rpb25zOiBbJ1VwZGF0ZUFwcGxpY2F0aW9uJ10gfSkKICAgIGludGNfMSAvLyAxCiAgICByZXR1cm4KCgovLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6OkFraXRhQmFzZUNvbnRyYWN0LnVwZGF0ZUFraXRhREFPW3JvdXRpbmddKCkgLT4gdm9pZDoKdXBkYXRlQWtpdGFEQU86CiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MjUKICAgIC8vIHVwZGF0ZUFraXRhREFPKGFraXRhREFPOiBBcHBsaWNhdGlvbik6IHZvaWQgewogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMQogICAgZHVwCiAgICBsZW4KICAgIHB1c2hpbnQgOAogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC51aW50NjQKICAgIGJ0b2kKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czoyNgogICAgLy8gbG9nZ2VkQXNzZXJ0KFR4bi5zZW5kZXIgPT09IHRoaXMuZ2V0QWtpdGFEQU9XYWxsZXQoKS5hZGRyZXNzLCBlcnJOb3RBa2l0YURhbykKICAgIHR4biBTZW5kZXIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czoxOQogICAgLy8gY29uc3QgW3dhbGxldElEXSA9IG9wLkFwcEdsb2JhbC5nZXRFeFVpbnQ2NCh0aGlzLmFraXRhREFPLnZhbHVlLCBCeXRlcyhBa2l0YURBT0dsb2JhbFN0YXRlS2V5c1dhbGxldCkpCiAgICBpbnRjXzAgLy8gMAogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE2CiAgICAvLyBha2l0YURBTyA9IEdsb2JhbFN0YXRlPEFwcGxpY2F0aW9uPih7IGtleTogR2xvYmFsU3RhdGVLZXlBa2l0YURBTyB9KQogICAgYnl0ZWNfMiAvLyAiYWtpdGFfZGFvIgogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjE5CiAgICAvLyBjb25zdCBbd2FsbGV0SURdID0gb3AuQXBwR2xvYmFsLmdldEV4VWludDY0KHRoaXMuYWtpdGFEQU8udmFsdWUsIEJ5dGVzKEFraXRhREFPR2xvYmFsU3RhdGVLZXlzV2FsbGV0KSkKICAgIGFwcF9nbG9iYWxfZ2V0X2V4CiAgICBhc3NlcnQgLy8gY2hlY2sgR2xvYmFsU3RhdGUgZXhpc3RzCiAgICBieXRlYyA2IC8vICJ3YWxsZXQiCiAgICBhcHBfZ2xvYmFsX2dldF9leAogICAgcG9wCiAgICAvLyBzbWFydF9jb250cmFjdHMvdXRpbHMvYmFzZS1jb250cmFjdHMvdXBncmFkZWFibGUudHM6MjYKICAgIC8vIGxvZ2dlZEFzc2VydChUeG4uc2VuZGVyID09PSB0aGlzLmdldEFraXRhREFPV2FsbGV0KCkuYWRkcmVzcywgZXJyTm90QWtpdGFEYW8pCiAgICBhcHBfcGFyYW1zX2dldCBBcHBBZGRyZXNzCiAgICBhc3NlcnQgLy8gYXBwbGljYXRpb24gZXhpc3RzCiAgICA9PQogICAgYm56IHVwZGF0ZUFraXRhREFPX2FmdGVyX2Fzc2VydEAzCiAgICBieXRlYyA3IC8vICJFUlI6ZXJyTmRhbyIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJOZGFvCgp1cGRhdGVBa2l0YURBT19hZnRlcl9hc3NlcnRAMzoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czoxNgogICAgLy8gYWtpdGFEQU8gPSBHbG9iYWxTdGF0ZTxBcHBsaWNhdGlvbj4oeyBrZXk6IEdsb2JhbFN0YXRlS2V5QWtpdGFEQU8gfSkKICAgIGJ5dGVjXzIgLy8gImFraXRhX2RhbyIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy91dGlscy9iYXNlLWNvbnRyYWN0cy91cGdyYWRlYWJsZS50czoyNwogICAgLy8gdGhpcy5ha2l0YURBTy52YWx1ZSA9IGFraXRhREFPCiAgICBzd2FwCiAgICBhcHBfZ2xvYmFsX3B1dAogICAgLy8gc21hcnRfY29udHJhY3RzL3V0aWxzL2Jhc2UtY29udHJhY3RzL3VwZ3JhZGVhYmxlLnRzOjI1CiAgICAvLyB1cGRhdGVBa2l0YURBTyhha2l0YURBTzogQXBwbGljYXRpb24pOiB2b2lkIHsKICAgIGludGNfMSAvLyAxCiAgICByZXR1cm4KCgovLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6OkJhZGdlUmVnaXN0cnkucHJvZmlsZShuYW1lOiBieXRlcywgaW1hZ2U6IGJ5dGVzLCBjcml0ZXJpYTogYnl0ZXMpIC0+IGJ5dGVzOgpwcm9maWxlOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIxMgogICAgLy8gcHJpdmF0ZSBwcm9maWxlKG5hbWU6IHN0cmluZywgaW1hZ2U6IHN0cmluZywgY3JpdGVyaWE6IHN0cmluZyk6IElzc3VlckluZm8gewogICAgcHJvdG8gMyAxCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjEzCiAgICAvLyBsb2dnZWRBc3NlcnQoQnl0ZXMobmFtZSkubGVuZ3RoID4gMCwgZXJyQmFkQXJndW1lbnQpCiAgICBmcmFtZV9kaWcgLTMKICAgIGxlbgogICAgZHVwCiAgICBibnogcHJvZmlsZV9hZnRlcl9hc3NlcnRAMgogICAgYnl0ZWMgMTMgLy8gIkVSUjplcnJCZ0JhIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnQmEKCnByb2ZpbGVfYWZ0ZXJfYXNzZXJ0QDI6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjE1CiAgICAvLyBCeXRlcyhuYW1lKS5sZW5ndGggPD0gTWF4SXNzdWVyTmFtZUJ5dGVzICYmCiAgICBkdXAKICAgIHB1c2hpbnQgNjQKICAgIDw9CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjE1LTIxNgogICAgLy8gQnl0ZXMobmFtZSkubGVuZ3RoIDw9IE1heElzc3Vlck5hbWVCeXRlcyAmJgogICAgLy8gICBCeXRlcyhpbWFnZSkubGVuZ3RoIDw9IE1heElzc3VlclVyaUJ5dGVzICYmCiAgICBieiBwcm9maWxlX2Jvb2xfZmFsc2VANgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIxNgogICAgLy8gQnl0ZXMoaW1hZ2UpLmxlbmd0aCA8PSBNYXhJc3N1ZXJVcmlCeXRlcyAmJgogICAgZnJhbWVfZGlnIC0yCiAgICBsZW4KICAgIGludGMgNCAvLyAyNTYKICAgIDw9CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjE1LTIxNgogICAgLy8gQnl0ZXMobmFtZSkubGVuZ3RoIDw9IE1heElzc3Vlck5hbWVCeXRlcyAmJgogICAgLy8gICBCeXRlcyhpbWFnZSkubGVuZ3RoIDw9IE1heElzc3VlclVyaUJ5dGVzICYmCiAgICBieiBwcm9maWxlX2Jvb2xfZmFsc2VANgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIxNwogICAgLy8gQnl0ZXMoY3JpdGVyaWEpLmxlbmd0aCA8PSBNYXhJc3N1ZXJVcmlCeXRlcywKICAgIGZyYW1lX2RpZyAtMQogICAgbGVuCiAgICBpbnRjIDQgLy8gMjU2CiAgICA8PQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIxNS0yMTcKICAgIC8vIEJ5dGVzKG5hbWUpLmxlbmd0aCA8PSBNYXhJc3N1ZXJOYW1lQnl0ZXMgJiYKICAgIC8vICAgQnl0ZXMoaW1hZ2UpLmxlbmd0aCA8PSBNYXhJc3N1ZXJVcmlCeXRlcyAmJgogICAgLy8gICBCeXRlcyhjcml0ZXJpYSkubGVuZ3RoIDw9IE1heElzc3VlclVyaUJ5dGVzLAogICAgYnogcHJvZmlsZV9ib29sX2ZhbHNlQDYKICAgIGludGNfMSAvLyAxCgpwcm9maWxlX2Jvb2xfbWVyZ2VANzoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMTQtMjE5CiAgICAvLyBsb2dnZWRBc3NlcnQoCiAgICAvLyAgIEJ5dGVzKG5hbWUpLmxlbmd0aCA8PSBNYXhJc3N1ZXJOYW1lQnl0ZXMgJiYKICAgIC8vICAgICBCeXRlcyhpbWFnZSkubGVuZ3RoIDw9IE1heElzc3VlclVyaUJ5dGVzICYmCiAgICAvLyAgICAgQnl0ZXMoY3JpdGVyaWEpLmxlbmd0aCA8PSBNYXhJc3N1ZXJVcmlCeXRlcywKICAgIC8vICAgZXJyVG9vTGFyZ2UsCiAgICAvLyApCiAgICBibnogcHJvZmlsZV9hZnRlcl9hc3NlcnRAOQogICAgYnl0ZWMgMTQgLy8gIkVSUjplcnJCZ1RsIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnVGwKCnByb2ZpbGVfYWZ0ZXJfYXNzZXJ0QDk6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjIyCiAgICAvLyBjb25zdCBjYWxsZXIgPSBHbG9iYWwuY2FsbGVyQXBwbGljYXRpb25JZAogICAgZ2xvYmFsIENhbGxlckFwcGxpY2F0aW9uSUQKICAgIGR1cAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIyMwogICAgLy8gY29uc3QgYXBwOiB1aW50NjQgPSBjYWxsZXIgIT09IDAgJiYgVHhuLnNlbmRlciA9PT0gQXBwbGljYXRpb24oY2FsbGVyKS5hZGRyZXNzID8gY2FsbGVyIDogMAogICAgYnogcHJvZmlsZV9ib29sX2ZhbHNlQDEyCiAgICB0eG4gU2VuZGVyCiAgICBkaWcgMQogICAgYXBwX3BhcmFtc19nZXQgQXBwQWRkcmVzcwogICAgYXNzZXJ0IC8vIGFwcGxpY2F0aW9uIGV4aXN0cwogICAgPT0KICAgIGJ6IHByb2ZpbGVfYm9vbF9mYWxzZUAxMgogICAgaW50Y18xIC8vIDEKCnByb2ZpbGVfYm9vbF9tZXJnZUAxMzoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMjMKICAgIC8vIGNvbnN0IGFwcDogdWludDY0ID0gY2FsbGVyICE9PSAwICYmIFR4bi5zZW5kZXIgPT09IEFwcGxpY2F0aW9uKGNhbGxlcikuYWRkcmVzcyA/IGNhbGxlciA6IDAKICAgIGludGNfMCAvLyAwCiAgICBjb3ZlciAyCiAgICBzZWxlY3QKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMjQKICAgIC8vIHJldHVybiB7IGFwcCwgbGlzdGVkOiBmYWxzZSwgbmFtZSwgaW1hZ2UsIGNyaXRlcmlhIH0KICAgIGl0b2IKICAgIHN3YXAKICAgIGl0b2IKICAgIGV4dHJhY3QgNiAyCiAgICBmcmFtZV9kaWcgLTMKICAgIGNvbmNhdAogICAgc3dhcAogICAgcHVzaGJ5dGVzIDB4MDAwMDBmCiAgICBjb25jYXQKICAgIGRpZyAxCiAgICBsZW4KICAgIHB1c2hpbnQgMTUKICAgICsKICAgIGZyYW1lX2RpZyAtMgogICAgbGVuCiAgICBpdG9iCiAgICBleHRyYWN0IDYgMgogICAgZnJhbWVfZGlnIC0yCiAgICBjb25jYXQKICAgIGRpZyAxCiAgICBpdG9iCiAgICBleHRyYWN0IDYgMgogICAgdW5jb3ZlciAzCiAgICBzd2FwCiAgICBjb25jYXQKICAgIGRpZyAxCiAgICBsZW4KICAgIHVuY292ZXIgMwogICAgKwogICAgZnJhbWVfZGlnIC0xCiAgICBsZW4KICAgIGl0b2IKICAgIGV4dHJhY3QgNiAyCiAgICBmcmFtZV9kaWcgLTEKICAgIGNvbmNhdAogICAgc3dhcAogICAgaXRvYgogICAgZXh0cmFjdCA2IDIKICAgIHVuY292ZXIgMgogICAgc3dhcAogICAgY29uY2F0CiAgICB1bmNvdmVyIDMKICAgIGNvbmNhdAogICAgdW5jb3ZlciAyCiAgICBjb25jYXQKICAgIHN3YXAKICAgIGNvbmNhdAogICAgcmV0c3ViCgpwcm9maWxlX2Jvb2xfZmFsc2VAMTI6CiAgICBpbnRjXzAgLy8gMAogICAgYiBwcm9maWxlX2Jvb2xfbWVyZ2VAMTMKCnByb2ZpbGVfYm9vbF9mYWxzZUA2OgogICAgaW50Y18wIC8vIDAKICAgIGIgcHJvZmlsZV9ib29sX21lcmdlQDcKCgovLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6OkJhZGdlUmVnaXN0cnkucmVmdW5kKHRvOiBieXRlcywgYW1vdW50OiB1aW50NjQpIC0+IHZvaWQ6CnJlZnVuZDoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMzUKICAgIC8vIHByaXZhdGUgcmVmdW5kKHRvOiBBY2NvdW50LCBhbW91bnQ6IHVpbnQ2NCk6IHZvaWQgewogICAgcHJvdG8gMiAwCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjM2CiAgICAvLyBpZiAoYW1vdW50ID09PSAwKSByZXR1cm4KICAgIGZyYW1lX2RpZyAtMQogICAgYm56IHJlZnVuZF9hZnRlcl9pZl9lbHNlQDIKICAgIHJldHN1YgoKcmVmdW5kX2FmdGVyX2lmX2Vsc2VAMjoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyMzgKICAgIC8vIGNvbnN0IFtiYWxhbmNlXSA9IG9wLkFjY3RQYXJhbXMuYWNjdEJhbGFuY2UodG8pCiAgICBmcmFtZV9kaWcgLTIKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0QmFsYW5jZQogICAgcG9wCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3JlZ2lzdHJ5LmFsZ28udHM6MjM5CiAgICAvLyBpZiAoYmFsYW5jZSA9PT0gMCAmJiBhbW91bnQgPCBHbG9iYWwubWluQmFsYW5jZSkgcmVjZWl2ZXIgPSBUeG4uc2VuZGVyCiAgICBieiByZWZ1bmRfYW5kX2NvbnRkQDMKICAgIGZyYW1lX2RpZyAtMgoKcmVmdW5kX2FmdGVyX2lmX2Vsc2VANToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvcmVnaXN0cnkuYWxnby50czoyNDAKICAgIC8vIGl0eG4ucGF5bWVudCh7IHJlY2VpdmVyLCBhbW91bnQsIGZlZTogMCB9KS5zdWJtaXQoKQogICAgaXR4bl9iZWdpbgogICAgZnJhbWVfZGlnIC0xCiAgICBpdHhuX2ZpZWxkIEFtb3VudAogICAgaXR4bl9maWVsZCBSZWNlaXZlcgogICAgaW50Y18xIC8vIDEKICAgIGl0eG5fZmllbGQgVHlwZUVudW0KICAgIGludGNfMCAvLyAwCiAgICBpdHhuX2ZpZWxkIEZlZQogICAgaXR4bl9zdWJtaXQKICAgIHJldHN1YgoKcmVmdW5kX2FuZF9jb250ZEAzOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIzOQogICAgLy8gaWYgKGJhbGFuY2UgPT09IDAgJiYgYW1vdW50IDwgR2xvYmFsLm1pbkJhbGFuY2UpIHJlY2VpdmVyID0gVHhuLnNlbmRlcgogICAgZnJhbWVfZGlnIC0xCiAgICBnbG9iYWwgTWluQmFsYW5jZQogICAgPAogICAgYm56IHJlZnVuZF9pZl9ib2R5QDQKICAgIGZyYW1lX2RpZyAtMgogICAgYiByZWZ1bmRfYWZ0ZXJfaWZfZWxzZUA1CgpyZWZ1bmRfaWZfYm9keUA0OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy9yZWdpc3RyeS5hbGdvLnRzOjIzOQogICAgLy8gaWYgKGJhbGFuY2UgPT09IDAgJiYgYW1vdW50IDwgR2xvYmFsLm1pbkJhbGFuY2UpIHJlY2VpdmVyID0gVHhuLnNlbmRlcgogICAgdHhuIFNlbmRlcgogICAgYiByZWZ1bmRfYWZ0ZXJfaWZfZWxzZUA1Cg==", "clear": "I3ByYWdtYSB2ZXJzaW9uIDEzCiNwcmFnbWEgdHlwZXRyYWNrIGZhbHNlCiNwcmFnbWEgYXV0b3NhbHQgZmFsc2UKCi8vIEBhbGdvcmFuZGZvdW5kYXRpb24vYWxnb3JhbmQtdHlwZXNjcmlwdC9iYXNlLWNvbnRyYWN0LmQudHM6OkJhc2VDb250cmFjdC5jbGVhclN0YXRlUHJvZ3JhbSgpIC0+IHVpbnQ2NDoKbWFpbjoKICAgIHB1c2hpbnQgMQogICAgcmV0dXJuCg==" }, "byteCode": { "approval": "DSAHAAEgAoACkAPEEyYPAWkEFR98dQlha2l0YV9kYW8BAAFkC0VSUjplcnJCZ0JwBndhbGxldAtFUlI6ZXJyTmRhbwS0S7ZaC0VSUjplcnJCZ05vBFIadH8LRVJSOmVyckJnTmQHdmVyc2lvbgtFUlI6ZXJyQmdCYQtFUlI6ZXJyQmdUbIAE6pGA3TYaAI4BAIMxGRREMRhB2AGCDgQsG+OlBKrr6UEEBqNl7gTXJfLDBKw8cKoEuAHFBAQt+w3CBMssmkUEy9iLEATGVYNFBMDCR4EElF88iQQz6SyUBIVN7eA2GgCODgBBAPMBNQHpAkECpwMOA30DzQQKBCgEQQSqAAEAI0OABM2a1n42GgCOAQANADEZgQQSMRgQREKCETYaAUkiWSUISwEVEkRXAgA2GgJJFYEIEkQXJwxPAmcqTGcjQzEWIwlJOBAjEkQ2GgFJIlklCEsBFRJEVwIANhoCSSJZJQhLARUSRFcCADYaA0kiWSUISwEVEkRXAgCInhEyCnMBTE4CRCgxAFC9RQFBDCgxAFC8SCgxAFBJvEhLAb8yCnMBTE4CREsDOAcyChJACCcFsABLAUsDD0FETwM4CE8CTwMJEkAIJwWwADEATFcACFCAAUBQJwhMULAjQ08DOAhBCCcFsAAxAE8DTwMJiOYRQksoMQBQvUUBQAgnCbAAKDEAUCKBCLoXMgpzAUQoMQBQvEgyCnMBRAkxAEsBiIYRMQBPAhZQK1AnCExQsBYpTFCwI0OAADEWIwlJOBAjEkQ2GgFHAhUkEkQ2GgJJIlklCEsBFRJEVwIATCSvE0GIAkkVQf4BI0AIJw2wAEkVSSEEDkAIJw6wACcESwNQSb1FAUEegAtFUlI6ZXJyQmdEZbAAMgpzAUxFB0QxAE8CFlcGAk8DUEyAAwAAI1BMUExJvEhMv0sBOAcyChJBSEsBOAgyCnMBREsECRJBKiNACCcFsAAxAFCAAUBQJwpMULAjQyJCKSJC/QE2GgFHAhUkEkQnBExQSb1FAUAIJwuwAEkiJLoxABJAHoALRVJSOmVyckJnTmmwADIKcwFETLxIMgpzAUQJMQBLAYjuDDEATwJMUCtQJwpMULAWKUxQsCNDNhoBSRUkEkQ2GgJJFSMSRCJTMQAiKmVEJwZlSHIIRBJACCcHsAAnBEsCUEm9RQFACCcLsABJvkQhBE8DSU4DVEsCJCO6IksDVE8DJE8Cu1cAIE8CTFArIk8DVCNJVFAnCkxQsCNDNhoBSRUkEkQ2GgJJFSMSRCJTMQAiKmVEJwZlSHIIRBJACCcHsAAoSwJQSb1FAUAIJwmwAEm+RIFATwNJTgNUSwKBCCO6IksDVE8DgQhPArtXAAhPAkxQKyJPA1QjSVRQJwhMULAjQzYaAUkVJBJENhoCSSJZJQhLARUSRFcCADYaA0kiWSUISwEVEkRXAgA2GgRJIlklCEsBFRJEVwIAiIgGFYEhCCEFCyEGCEwoTFC9QTyBIQghBQshBghMSUsCDUESTAkWKUxQsCNDRgIiQhNIIkxCLTYaAUkiWSUISwEVEkRXAgBJFRZXBgJMUIAjAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACNMUBWBIQghBQshBggWKUxQsCNDNhoBSRUkEkQ2GgJJFSQSRCcETFBJvUUBQBgiKyJPAlQpTFCwI0NJJCO6IlNBGEkiJLpLAhJBBiNCOSJCPzYaAUkVJBJEJwRMUEm9RQFACCcLsAC+RClMULAjQzYaAUkVJBJEKExQvUUBKyJPAlQpTFCwI0M2GgFJFSQSRChMUEm9RQFACCcJsAC+RClMULAjQzYaAUkiWSUISwEVEkRXAgAxACIqZUQnBmVIcghEEkAIJwewACIqZUSAA3BhbGVIgRBbMg0SQB6AC0VSUjplcnJJdXBnsAAnDExnI0M2GgFJFYEIEkQXMQAiKmVEJwZlSHIIRBJACCcHsAAqTGcjQ4oDAYv9FUlACCcNsABJgUAOQf4Bi/4VIQQOQewBi/8VIQQOQdoBI0AIJw6wADINSUG4ATEASwFyCEQSQaIBIyJOAk0WTBZXBgKL/VBMgAMAAA9QSwEVgQ8Ii/4VFlcGAov+UEsBFlcGAk8DTFBLARVPAwiL/xUWVwYCi/9QTBZXBgJPAkxQTwNQTwJQTFCJIkKhASJC2QGKAgCL/0ACiYv+cwBIQSKL/rGL/7IIsgcjshAisgGziYv/MgEMQAiL/kIvMQBCNw==", "clear": "DYEBQw==" }, "events": [{ "name": "IssuerChanged", "args": [{ "type": "address", "name": "issuer" }, { "type": "uint64", "name": "app" }, { "type": "bool", "name": "listed" }, { "type": "bool", "name": "exists", "desc": "false when the profile was removed." }] }, { "name": "DesignChanged", "args": [{ "type": "byte[32]", "name": "hash" }, { "type": "address", "name": "issuer" }, { "type": "bool", "name": "approved" }, { "type": "bool", "name": "exists", "desc": "false when the design was removed." }] }], "templateVariables": {} };
var BadgeRegistryParamsFactory = class _BadgeRegistryParamsFactory {
  /**
   * Gets available create ABI call param factories
   */
  static get create() {
    return {
      _resolveByMethod(params) {
        switch (params.method) {
          case "create":
          case "create(string,uint64)void":
            return _BadgeRegistryParamsFactory.create.create(params);
        }
        throw new Error(`Unknown ' + verb + ' method`);
      },
      /**
       * Constructs create ABI call params for the BadgeRegistry smart contract using the create(string,uint64)void ABI method
       *
       * @param params Parameters for the call
       * @returns An `AppClientMethodCallParams` object for the call
       */
      create(params) {
        return {
          ...params,
          method: "create(string,uint64)void",
          args: Array.isArray(params.args) ? params.args : [params.args.version, params.args.akitaDao]
        };
      }
    };
  }
  /**
   * Gets available update ABI call param factories
   */
  static get update() {
    return {
      _resolveByMethod(params) {
        switch (params.method) {
          case "update":
          case "update(string)void":
            return _BadgeRegistryParamsFactory.update.update(params);
        }
        throw new Error(`Unknown ' + verb + ' method`);
      },
      /**
       * Constructs update ABI call params for the BadgeRegistry smart contract using the update(string)void ABI method
       *
       * @param params Parameters for the call
       * @returns An `AppClientMethodCallParams` object for the call
       */
      update(params) {
        return {
          ...params,
          method: "update(string)void",
          args: Array.isArray(params.args) ? params.args : [params.args.newVersion]
        };
      }
    };
  }
  /**
   * Constructs a no op call for the setIssuer(pay,string,string,string)void ABI method
   *
   * Create or replace the sender's profile. Clears its listing.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static setIssuer(params) {
    return {
      ...params,
      method: "setIssuer(pay,string,string,string)void",
      args: Array.isArray(params.args) ? params.args : [params.args.payment, params.args.name, params.args.image, params.args.criteria]
    };
  }
  /**
   * Constructs a no op call for the removeIssuer()uint64 ABI method
   *
   * Delete the sender's profile and refund its deposit.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static removeIssuer(params) {
    return {
      ...params,
      method: "removeIssuer()uint64",
      args: Array.isArray(params.args) ? params.args : []
    };
  }
  /**
     * Constructs a no op call for the proposeDesign(pay,byte[32],string)void ABI method
     *
    * Propose a badge design for review: `hash` is the metadata hash its NFTs will carry, `uri` where
    its files are. The sender becomes the design's issuer. Takes a deposit of exactly `designCost`.
  
     *
     * @param params Parameters for the call
     * @returns An `AppClientMethodCallParams` object for the call
     */
  static proposeDesign(params) {
    return {
      ...params,
      method: "proposeDesign(pay,byte[32],string)void",
      args: Array.isArray(params.args) ? params.args : [params.args.payment, params.args.hash, params.args.uri]
    };
  }
  /**
   * Constructs a no op call for the removeDesign(byte[32])uint64 ABI method
   *
   * Remove a design the sender proposed and refund its deposit. Badges already granted stay.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static removeDesign(params) {
    return {
      ...params,
      method: "removeDesign(byte[32])uint64",
      args: Array.isArray(params.args) ? params.args : [params.args.hash]
    };
  }
  /**
   * Constructs a no op call for the setDesignApproved(byte[32],bool)void ABI method
   *
   * Approve a design once it renders, or withdraw the approval. Only the Akita DAO's wallet.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static setDesignApproved(params) {
    return {
      ...params,
      method: "setDesignApproved(byte[32],bool)void",
      args: Array.isArray(params.args) ? params.args : [params.args.hash, params.args.approved]
    };
  }
  /**
   * Constructs a no op call for the setListed(address,bool)void ABI method
   *
   * List or unlist an issuer. Only the Akita DAO's wallet.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static setListed(params) {
    return {
      ...params,
      method: "setListed(address,bool)void",
      args: Array.isArray(params.args) ? params.args : [params.args.issuer, params.args.listed]
    };
  }
  /**
     * Constructs a no op call for the issuerCost(address,string,string,string)uint64 ABI method
     *
    * The payment `setIssuer` takes from `issuer` for this profile: the growth in deposit, or zero
    when the new profile is no larger than the stored one.
  
     *
     * @param params Parameters for the call
     * @returns An `AppClientMethodCallParams` object for the call
     */
  static issuerCost(params) {
    return {
      ...params,
      method: "issuerCost(address,string,string,string)uint64",
      args: Array.isArray(params.args) ? params.args : [params.args.issuer, params.args.name, params.args.image, params.args.criteria]
    };
  }
  /**
   * Constructs a no op call for the designCost(string)uint64 ABI method
   *
   * The deposit `proposeDesign` takes for a design with this URI.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static designCost(params) {
    return {
      ...params,
      method: "designCost(string)uint64",
      args: Array.isArray(params.args) ? params.args : [params.args.uri]
    };
  }
  /**
   * Constructs a no op call for the isApprovedDesign(address,byte[32])bool ABI method
   *
   * Whether `hash` is a design `issuer` proposed and the DAO approved. The vault asks this on every grant.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static isApprovedDesign(params) {
    return {
      ...params,
      method: "isApprovedDesign(address,byte[32])bool",
      args: Array.isArray(params.args) ? params.args : [params.args.issuer, params.args.hash]
    };
  }
  /**
   * Constructs a no op call for the getDesign(byte[32])(address,bool,string) ABI method
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static getDesign(params) {
    return {
      ...params,
      method: "getDesign(byte[32])(address,bool,string)",
      args: Array.isArray(params.args) ? params.args : [params.args.hash]
    };
  }
  /**
   * Constructs a no op call for the isIssuer(address)bool ABI method
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static isIssuer(params) {
    return {
      ...params,
      method: "isIssuer(address)bool",
      args: Array.isArray(params.args) ? params.args : [params.args.issuer]
    };
  }
  /**
   * Constructs a no op call for the getIssuer(address)(uint64,bool,string,string,string) ABI method
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static getIssuer(params) {
    return {
      ...params,
      method: "getIssuer(address)(uint64,bool,string,string,string)",
      args: Array.isArray(params.args) ? params.args : [params.args.issuer]
    };
  }
  /**
   * Constructs a no op call for the updateAkitaDAO(uint64)void ABI method
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static updateAkitaDao(params) {
    return {
      ...params,
      method: "updateAkitaDAO(uint64)void",
      args: Array.isArray(params.args) ? params.args : [params.args.akitaDao]
    };
  }
  /**
   * Constructs a no op call for the opUp()void ABI method
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static opUp(params) {
    return {
      ...params,
      method: "opUp()void",
      args: Array.isArray(params.args) ? params.args : []
    };
  }
};
var BadgeRegistryFactory = (_class = class {
  /**
   * The underlying `AppFactory` for when you want to have more flexibility
   */
  
  /**
   * Creates a new instance of `BadgeRegistryFactory`
   *
   * @param params The parameters to initialise the app factory with
   */
  constructor(params) {;_class.prototype.__init.call(this);_class.prototype.__init2.call(this);_class.prototype.__init3.call(this);
    this.appFactory = new (0, _appfactory.AppFactory)({
      ...params,
      appSpec: APP_SPEC
    });
  }
  /** The name of the app (from the ARC-32 / ARC-56 app spec or override). */
  get appName() {
    return this.appFactory.appName;
  }
  /** The ARC-56 app spec being used */
  get appSpec() {
    return APP_SPEC;
  }
  /** A reference to the underlying `AlgorandClient` this app factory is using. */
  get algorand() {
    return this.appFactory.algorand;
  }
  /**
   * Returns a new `AppClient` client for an app instance of the given ID.
   *
   * Automatically populates appName, defaultSender and source maps from the factory
   * if not specified in the params.
   * @param params The parameters to create the app client
   * @returns The `AppClient`
   */
  getAppClientById(params) {
    return new BadgeRegistryClient(this.appFactory.getAppClientById(params));
  }
  /**
   * Returns a new `AppClient` client, resolving the app by creator address and name
   * using AlgoKit app deployment semantics (i.e. looking for the app creation transaction note).
   *
   * Automatically populates appName, defaultSender and source maps from the factory
   * if not specified in the params.
   * @param params The parameters to create the app client
   * @returns The `AppClient`
   */
  async getAppClientByCreatorAndName(params) {
    return new BadgeRegistryClient(await this.appFactory.getAppClientByCreatorAndName(params));
  }
  /**
   * Idempotently deploys the BadgeRegistry smart contract.
   *
   * @param params The arguments for the contract calls and any additional parameters for the call
   * @returns The deployment result
   */
  async deploy(params = {}) {
    var _a, _b;
    const result = await this.appFactory.deploy({
      ...params,
      createParams: ((_a = params.createParams) == null ? void 0 : _a.method) ? BadgeRegistryParamsFactory.create._resolveByMethod(params.createParams) : params.createParams ? params.createParams : void 0,
      updateParams: ((_b = params.updateParams) == null ? void 0 : _b.method) ? BadgeRegistryParamsFactory.update._resolveByMethod(params.updateParams) : params.updateParams ? params.updateParams : void 0
    });
    return { result: result.result, appClient: new BadgeRegistryClient(result.appClient) };
  }
  /**
   * Get parameters to create transactions (create and deploy related calls) for the current app. A good mental model for this is that these parameters represent a deferred transaction creation.
   */
  __init() {this.params = {
    /**
     * Gets available create methods
     */
    create: {
      /**
       * Creates a new instance of the BadgeRegistry smart contract using the create(string,uint64)void ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The create params
       */
      create: (params) => {
        return this.appFactory.params.create(BadgeRegistryParamsFactory.create.create(params));
      }
    },
    /**
     * Gets available deployUpdate methods
     */
    deployUpdate: {
      /**
       * Updates an existing instance of the BadgeRegistry smart contract using the update(string)void ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The deployUpdate params
       */
      update: (params) => {
        return this.appFactory.params.deployUpdate(BadgeRegistryParamsFactory.update.update(params));
      }
    }
  }}
  /**
   * Create transactions for the current app
   */
  __init2() {this.createTransaction = {
    /**
     * Gets available create methods
     */
    create: {
      /**
       * Creates a new instance of the BadgeRegistry smart contract using the create(string,uint64)void ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The create transaction
       */
      create: (params) => {
        return this.appFactory.createTransaction.create(BadgeRegistryParamsFactory.create.create(params));
      }
    }
  }}
  /**
   * Send calls to the current app
   */
  __init3() {this.send = {
    /**
     * Gets available create methods
     */
    create: {
      /**
       * Creates a new instance of the BadgeRegistry smart contract using an ABI method call using the create(string,uint64)void ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The create result
       */
      create: async (params) => {
        const result = await this.appFactory.send.create(BadgeRegistryParamsFactory.create.create(params));
        return { result: { ...result.result, return: result.result.return }, appClient: new BadgeRegistryClient(result.appClient) };
      }
    }
  }}
}, _class);
var BadgeRegistryClient = (_class2 = class _BadgeRegistryClient {
  /**
   * The underlying `AppClient` for when you want to have more flexibility
   */
  
  constructor(appClientOrParams) {;_class2.prototype.__init4.call(this);_class2.prototype.__init5.call(this);_class2.prototype.__init6.call(this);_class2.prototype.__init7.call(this);
    this.appClient = appClientOrParams instanceof _appclient.AppClient ? appClientOrParams : new (0, _appclient.AppClient)({
      ...appClientOrParams,
      appSpec: APP_SPEC
    });
  }
  /**
   * Checks for decode errors on the given return value and maps the return value to the return type for the given method
   * @returns The typed return value or undefined if there was no value
   */
  decodeReturnValue(method, returnValue) {
    return returnValue !== void 0 ? _apparc56.getArc56ReturnValue.call(void 0, returnValue, this.appClient.getABIMethod(method), APP_SPEC.structs) : void 0;
  }
  /**
   * Returns a new `BadgeRegistryClient` client, resolving the app by creator address and name
   * using AlgoKit app deployment semantics (i.e. looking for the app creation transaction note).
   * @param params The parameters to create the app client
   */
  static async fromCreatorAndName(params) {
    return new _BadgeRegistryClient(await _appclient.AppClient.fromCreatorAndName({ ...params, appSpec: APP_SPEC }));
  }
  /**
   * Returns an `BadgeRegistryClient` instance for the current network based on
   * pre-determined network-specific app IDs specified in the ARC-56 app spec.
   *
   * If no IDs are in the app spec or the network isn't recognised, an error is thrown.
   * @param params The parameters to create the app client
   */
  static async fromNetwork(params) {
    return new _BadgeRegistryClient(await _appclient.AppClient.fromNetwork({ ...params, appSpec: APP_SPEC }));
  }
  /** The ID of the app instance this client is linked to. */
  get appId() {
    return this.appClient.appId;
  }
  /** The app address of the app instance this client is linked to. */
  get appAddress() {
    return this.appClient.appAddress;
  }
  /** The name of the app. */
  get appName() {
    return this.appClient.appName;
  }
  /** The ARC-56 app spec being used */
  get appSpec() {
    return this.appClient.appSpec;
  }
  /** A reference to the underlying `AlgorandClient` this app client is using. */
  get algorand() {
    return this.appClient.algorand;
  }
  /**
   * Get parameters to create transactions for the current app. A good mental model for this is that these parameters represent a deferred transaction creation.
   */
  __init4() {this.params = {
    /**
     * Gets available update methods
     */
    update: {
      /**
       * Updates an existing instance of the BadgeRegistry smart contract using the `update(string)void` ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The update params
       */
      update: (params) => {
        return this.appClient.params.update(BadgeRegistryParamsFactory.update.update(params));
      }
    },
    /**
     * Makes a clear_state call to an existing instance of the BadgeRegistry smart contract.
     *
     * @param params The params for the bare (raw) call
     * @returns The clearState result
     */
    clearState: (params) => {
      return this.appClient.params.bare.clearState(params);
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setIssuer(pay,string,string,string)void` ABI method.
     *
     * Create or replace the sender's profile. Clears its listing.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    setIssuer: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.setIssuer(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `removeIssuer()uint64` ABI method.
     *
     * Delete the sender's profile and refund its deposit.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    removeIssuer: (params = { args: [] }) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.removeIssuer(params));
    },
    /**
         * Makes a call to the BadgeRegistry smart contract using the `proposeDesign(pay,byte[32],string)void` ABI method.
         *
        * Propose a badge design for review: `hash` is the metadata hash its NFTs will carry, `uri` where
        its files are. The sender becomes the design's issuer. Takes a deposit of exactly `designCost`.
    
         *
         * @param params The params for the smart contract call
         * @returns The call params
         */
    proposeDesign: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.proposeDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `removeDesign(byte[32])uint64` ABI method.
     *
     * Remove a design the sender proposed and refund its deposit. Badges already granted stay.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    removeDesign: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.removeDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setDesignApproved(byte[32],bool)void` ABI method.
     *
     * Approve a design once it renders, or withdraw the approval. Only the Akita DAO's wallet.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    setDesignApproved: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.setDesignApproved(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setListed(address,bool)void` ABI method.
     *
     * List or unlist an issuer. Only the Akita DAO's wallet.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    setListed: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.setListed(params));
    },
    /**
         * Makes a call to the BadgeRegistry smart contract using the `issuerCost(address,string,string,string)uint64` ABI method.
         *
         * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
         *
        * The payment `setIssuer` takes from `issuer` for this profile: the growth in deposit, or zero
        when the new profile is no larger than the stored one.
    
         *
         * @param params The params for the smart contract call
         * @returns The call params
         */
    issuerCost: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.issuerCost(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `designCost(string)uint64` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * The deposit `proposeDesign` takes for a design with this URI.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    designCost: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.designCost(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `isApprovedDesign(address,byte[32])bool` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * Whether `hash` is a design `issuer` proposed and the DAO approved. The vault asks this on every grant.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    isApprovedDesign: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.isApprovedDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `getDesign(byte[32])(address,bool,string)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    getDesign: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.getDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `isIssuer(address)bool` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    isIssuer: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.isIssuer(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `getIssuer(address)(uint64,bool,string,string,string)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    getIssuer: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.getIssuer(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `updateAkitaDAO(uint64)void` ABI method.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    updateAkitaDao: (params) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.updateAkitaDao(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `opUp()void` ABI method.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    opUp: (params = { args: [] }) => {
      return this.appClient.params.call(BadgeRegistryParamsFactory.opUp(params));
    }
  }}
  /**
   * Create transactions for the current app
   */
  __init5() {this.createTransaction = {
    /**
     * Gets available update methods
     */
    update: {
      /**
       * Updates an existing instance of the BadgeRegistry smart contract using the `update(string)void` ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The update transaction
       */
      update: (params) => {
        return this.appClient.createTransaction.update(BadgeRegistryParamsFactory.update.update(params));
      }
    },
    /**
     * Makes a clear_state call to an existing instance of the BadgeRegistry smart contract.
     *
     * @param params The params for the bare (raw) call
     * @returns The clearState result
     */
    clearState: (params) => {
      return this.appClient.createTransaction.bare.clearState(params);
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setIssuer(pay,string,string,string)void` ABI method.
     *
     * Create or replace the sender's profile. Clears its listing.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    setIssuer: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.setIssuer(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `removeIssuer()uint64` ABI method.
     *
     * Delete the sender's profile and refund its deposit.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    removeIssuer: (params = { args: [] }) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.removeIssuer(params));
    },
    /**
         * Makes a call to the BadgeRegistry smart contract using the `proposeDesign(pay,byte[32],string)void` ABI method.
         *
        * Propose a badge design for review: `hash` is the metadata hash its NFTs will carry, `uri` where
        its files are. The sender becomes the design's issuer. Takes a deposit of exactly `designCost`.
    
         *
         * @param params The params for the smart contract call
         * @returns The call transaction
         */
    proposeDesign: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.proposeDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `removeDesign(byte[32])uint64` ABI method.
     *
     * Remove a design the sender proposed and refund its deposit. Badges already granted stay.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    removeDesign: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.removeDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setDesignApproved(byte[32],bool)void` ABI method.
     *
     * Approve a design once it renders, or withdraw the approval. Only the Akita DAO's wallet.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    setDesignApproved: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.setDesignApproved(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setListed(address,bool)void` ABI method.
     *
     * List or unlist an issuer. Only the Akita DAO's wallet.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    setListed: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.setListed(params));
    },
    /**
         * Makes a call to the BadgeRegistry smart contract using the `issuerCost(address,string,string,string)uint64` ABI method.
         *
         * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
         *
        * The payment `setIssuer` takes from `issuer` for this profile: the growth in deposit, or zero
        when the new profile is no larger than the stored one.
    
         *
         * @param params The params for the smart contract call
         * @returns The call transaction
         */
    issuerCost: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.issuerCost(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `designCost(string)uint64` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * The deposit `proposeDesign` takes for a design with this URI.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    designCost: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.designCost(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `isApprovedDesign(address,byte[32])bool` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * Whether `hash` is a design `issuer` proposed and the DAO approved. The vault asks this on every grant.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    isApprovedDesign: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.isApprovedDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `getDesign(byte[32])(address,bool,string)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    getDesign: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.getDesign(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `isIssuer(address)bool` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    isIssuer: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.isIssuer(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `getIssuer(address)(uint64,bool,string,string,string)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    getIssuer: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.getIssuer(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `updateAkitaDAO(uint64)void` ABI method.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    updateAkitaDao: (params) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.updateAkitaDao(params));
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `opUp()void` ABI method.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    opUp: (params = { args: [] }) => {
      return this.appClient.createTransaction.call(BadgeRegistryParamsFactory.opUp(params));
    }
  }}
  /**
   * Send calls to the current app
   */
  __init6() {this.send = {
    /**
     * Gets available update methods
     */
    update: {
      /**
       * Updates an existing instance of the BadgeRegistry smart contract using the `update(string)void` ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The update result
       */
      update: async (params) => {
        const result = await this.appClient.send.update(BadgeRegistryParamsFactory.update.update(params));
        return { ...result, return: result.return };
      }
    },
    /**
     * Makes a clear_state call to an existing instance of the BadgeRegistry smart contract.
     *
     * @param params The params for the bare (raw) call
     * @returns The clearState result
     */
    clearState: (params) => {
      return this.appClient.send.bare.clearState(params);
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setIssuer(pay,string,string,string)void` ABI method.
     *
     * Create or replace the sender's profile. Clears its listing.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    setIssuer: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.setIssuer(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `removeIssuer()uint64` ABI method.
     *
     * Delete the sender's profile and refund its deposit.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    removeIssuer: async (params = { args: [] }) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.removeIssuer(params));
      return { ...result, return: result.return };
    },
    /**
         * Makes a call to the BadgeRegistry smart contract using the `proposeDesign(pay,byte[32],string)void` ABI method.
         *
        * Propose a badge design for review: `hash` is the metadata hash its NFTs will carry, `uri` where
        its files are. The sender becomes the design's issuer. Takes a deposit of exactly `designCost`.
    
         *
         * @param params The params for the smart contract call
         * @returns The call result
         */
    proposeDesign: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.proposeDesign(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `removeDesign(byte[32])uint64` ABI method.
     *
     * Remove a design the sender proposed and refund its deposit. Badges already granted stay.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    removeDesign: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.removeDesign(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setDesignApproved(byte[32],bool)void` ABI method.
     *
     * Approve a design once it renders, or withdraw the approval. Only the Akita DAO's wallet.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    setDesignApproved: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.setDesignApproved(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `setListed(address,bool)void` ABI method.
     *
     * List or unlist an issuer. Only the Akita DAO's wallet.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    setListed: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.setListed(params));
      return { ...result, return: result.return };
    },
    /**
         * Makes a call to the BadgeRegistry smart contract using the `issuerCost(address,string,string,string)uint64` ABI method.
         *
         * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
         *
        * The payment `setIssuer` takes from `issuer` for this profile: the growth in deposit, or zero
        when the new profile is no larger than the stored one.
    
         *
         * @param params The params for the smart contract call
         * @returns The call result
         */
    issuerCost: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.issuerCost(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `designCost(string)uint64` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * The deposit `proposeDesign` takes for a design with this URI.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    designCost: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.designCost(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `isApprovedDesign(address,byte[32])bool` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * Whether `hash` is a design `issuer` proposed and the DAO approved. The vault asks this on every grant.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    isApprovedDesign: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.isApprovedDesign(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `getDesign(byte[32])(address,bool,string)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    getDesign: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.getDesign(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `isIssuer(address)bool` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    isIssuer: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.isIssuer(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `getIssuer(address)(uint64,bool,string,string,string)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    getIssuer: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.getIssuer(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `updateAkitaDAO(uint64)void` ABI method.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    updateAkitaDao: async (params) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.updateAkitaDao(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeRegistry smart contract using the `opUp()void` ABI method.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    opUp: async (params = { args: [] }) => {
      const result = await this.appClient.send.call(BadgeRegistryParamsFactory.opUp(params));
      return { ...result, return: result.return };
    }
  }}
  /**
   * Clone this app client with different params
   *
   * @param params The params to use for the the cloned app client. Omit a param to keep the original value. Set a param to override the original value. Setting to undefined will clear the original value.
   * @returns A new app client with the altered params
   */
  clone(params) {
    return new _BadgeRegistryClient(this.appClient.clone(params));
  }
  /**
     * Makes a readonly (simulated) call to the BadgeRegistry smart contract using the `issuerCost(address,string,string,string)uint64` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
    * The payment `setIssuer` takes from `issuer` for this profile: the growth in deposit, or zero
    when the new profile is no larger than the stored one.
  
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
  async issuerCost(params) {
    const result = await this.appClient.send.call(BadgeRegistryParamsFactory.issuerCost(params));
    return result.return;
  }
  /**
   * Makes a readonly (simulated) call to the BadgeRegistry smart contract using the `designCost(string)uint64` ABI method.
   *
   * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
   *
   * The deposit `proposeDesign` takes for a design with this URI.
   *
   * @param params The params for the smart contract call
   * @returns The call result
   */
  async designCost(params) {
    const result = await this.appClient.send.call(BadgeRegistryParamsFactory.designCost(params));
    return result.return;
  }
  /**
   * Makes a readonly (simulated) call to the BadgeRegistry smart contract using the `isApprovedDesign(address,byte[32])bool` ABI method.
   *
   * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
   *
   * Whether `hash` is a design `issuer` proposed and the DAO approved. The vault asks this on every grant.
   *
   * @param params The params for the smart contract call
   * @returns The call result
   */
  async isApprovedDesign(params) {
    const result = await this.appClient.send.call(BadgeRegistryParamsFactory.isApprovedDesign(params));
    return result.return;
  }
  /**
   * Makes a readonly (simulated) call to the BadgeRegistry smart contract using the `getDesign(byte[32])(address,bool,string)` ABI method.
   *
   * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
   *
   * @param params The params for the smart contract call
   * @returns The call result
   */
  async getDesign(params) {
    const result = await this.appClient.send.call(BadgeRegistryParamsFactory.getDesign(params));
    return result.return;
  }
  /**
   * Makes a readonly (simulated) call to the BadgeRegistry smart contract using the `isIssuer(address)bool` ABI method.
   *
   * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
   *
   * @param params The params for the smart contract call
   * @returns The call result
   */
  async isIssuer(params) {
    const result = await this.appClient.send.call(BadgeRegistryParamsFactory.isIssuer(params));
    return result.return;
  }
  /**
   * Makes a readonly (simulated) call to the BadgeRegistry smart contract using the `getIssuer(address)(uint64,bool,string,string,string)` ABI method.
   *
   * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
   *
   * @param params The params for the smart contract call
   * @returns The call result
   */
  async getIssuer(params) {
    const result = await this.appClient.send.call(BadgeRegistryParamsFactory.getIssuer(params));
    return result.return;
  }
  /**
   * Methods to access state for the current BadgeRegistry app
   */
  __init7() {this.state = {
    /**
     * Methods to access global state for the current BadgeRegistry app
     */
    global: {
      /**
       * Get all current keyed values from global state
       */
      getAll: async () => {
        const result = await this.appClient.state.global.getAll();
        return {
          version: result.version,
          akitaDao: result.akitaDAO
        };
      },
      /**
       * Get the current value of the version key in global state
       */
      version: async () => {
        return await this.appClient.state.global.getValue("version");
      },
      /**
       * Get the current value of the akitaDAO key in global state
       */
      akitaDao: async () => {
        return await this.appClient.state.global.getValue("akitaDAO");
      }
    },
    /**
     * Methods to access box state for the current BadgeRegistry app
     */
    box: {
      /**
       * Get all current keyed values from box state
       */
      getAll: async () => {
        const result = await this.appClient.state.box.getAll();
        return {};
      },
      /**
       * Get values from the issuers map in box state
       */
      issuers: {
        /**
         * Get all current values of the issuers map in box state
         */
        getMap: async () => {
          return await this.appClient.state.box.getMap("issuers");
        },
        /**
         * Get a current value of the issuers map by key from box state
         */
        value: async (key) => {
          return await this.appClient.state.box.getMapValue("issuers", key);
        }
      },
      /**
       * Get values from the designs map in box state
       */
      designs: {
        /**
         * Get all current values of the designs map in box state
         */
        getMap: async () => {
          return await this.appClient.state.box.getMap("designs");
        },
        /**
         * Get a current value of the designs map by key from box state
         */
        value: async (key) => {
          return await this.appClient.state.box.getMapValue("designs", key);
        }
      }
    }
  }}
  newGroup() {
    const client = this;
    const composer = this.algorand.newGroup();
    let promiseChain = Promise.resolve();
    const resultMappers = [];
    return {
      /**
       * Add a setIssuer(pay,string,string,string)void method call against the BadgeRegistry contract
       */
      setIssuer(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.setIssuer(params)));
        resultMappers.push(void 0);
        return this;
      },
      /**
       * Add a removeIssuer()uint64 method call against the BadgeRegistry contract
       */
      removeIssuer(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.removeIssuer(params)));
        resultMappers.push((v) => client.decodeReturnValue("removeIssuer()uint64", v));
        return this;
      },
      /**
       * Add a proposeDesign(pay,byte[32],string)void method call against the BadgeRegistry contract
       */
      proposeDesign(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.proposeDesign(params)));
        resultMappers.push(void 0);
        return this;
      },
      /**
       * Add a removeDesign(byte[32])uint64 method call against the BadgeRegistry contract
       */
      removeDesign(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.removeDesign(params)));
        resultMappers.push((v) => client.decodeReturnValue("removeDesign(byte[32])uint64", v));
        return this;
      },
      /**
       * Add a setDesignApproved(byte[32],bool)void method call against the BadgeRegistry contract
       */
      setDesignApproved(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.setDesignApproved(params)));
        resultMappers.push(void 0);
        return this;
      },
      /**
       * Add a setListed(address,bool)void method call against the BadgeRegistry contract
       */
      setListed(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.setListed(params)));
        resultMappers.push(void 0);
        return this;
      },
      /**
       * Add a issuerCost(address,string,string,string)uint64 method call against the BadgeRegistry contract
       */
      issuerCost(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.issuerCost(params)));
        resultMappers.push((v) => client.decodeReturnValue("issuerCost(address,string,string,string)uint64", v));
        return this;
      },
      /**
       * Add a designCost(string)uint64 method call against the BadgeRegistry contract
       */
      designCost(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.designCost(params)));
        resultMappers.push((v) => client.decodeReturnValue("designCost(string)uint64", v));
        return this;
      },
      /**
       * Add a isApprovedDesign(address,byte[32])bool method call against the BadgeRegistry contract
       */
      isApprovedDesign(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.isApprovedDesign(params)));
        resultMappers.push((v) => client.decodeReturnValue("isApprovedDesign(address,byte[32])bool", v));
        return this;
      },
      /**
       * Add a getDesign(byte[32])(address,bool,string) method call against the BadgeRegistry contract
       */
      getDesign(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.getDesign(params)));
        resultMappers.push((v) => client.decodeReturnValue("getDesign(byte[32])(address,bool,string)", v));
        return this;
      },
      /**
       * Add a isIssuer(address)bool method call against the BadgeRegistry contract
       */
      isIssuer(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.isIssuer(params)));
        resultMappers.push((v) => client.decodeReturnValue("isIssuer(address)bool", v));
        return this;
      },
      /**
       * Add a getIssuer(address)(uint64,bool,string,string,string) method call against the BadgeRegistry contract
       */
      getIssuer(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.getIssuer(params)));
        resultMappers.push((v) => client.decodeReturnValue("getIssuer(address)(uint64,bool,string,string,string)", v));
        return this;
      },
      /**
       * Add a updateAkitaDAO(uint64)void method call against the BadgeRegistry contract
       */
      updateAkitaDao(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.updateAkitaDao(params)));
        resultMappers.push(void 0);
        return this;
      },
      /**
       * Add a opUp()void method call against the BadgeRegistry contract
       */
      opUp(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.opUp(params)));
        resultMappers.push(void 0);
        return this;
      },
      get update() {
        return {
          update: (params) => {
            promiseChain = promiseChain.then(async () => composer.addAppUpdateMethodCall(await client.params.update.update(params)));
            resultMappers.push(void 0);
            return this;
          }
        };
      },
      /**
       * Add a clear state call to the BadgeRegistry contract
       */
      clearState(params) {
        promiseChain = promiseChain.then(() => composer.addAppCall(client.params.clearState(params)));
        return this;
      },
      addTransaction(txn, signer) {
        promiseChain = promiseChain.then(() => composer.addTransaction(txn, signer));
        return this;
      },
      async composer() {
        await promiseChain;
        return composer;
      },
      async simulate(options) {
        var _a;
        await promiseChain;
        const result = await (!options ? composer.simulate() : composer.simulate(options));
        return {
          ...result,
          returns: (_a = result.returns) == null ? void 0 : _a.map((val, i) => resultMappers[i] !== void 0 ? resultMappers[i](val) : val.returnValue)
        };
      },
      async send(params) {
        var _a;
        await promiseChain;
        const result = await composer.send(params);
        return {
          ...result,
          returns: (_a = result.returns) == null ? void 0 : _a.map((val, i) => resultMappers[i] !== void 0 ? resultMappers[i](val) : val.returnValue)
        };
      }
    };
  }
}, _class2);

// src/generated/BadgeVaultClient.ts





var APP_SPEC2 = { "name": "BadgeVault", "structs": { "BadgeInfo": [{ "name": "issuer", "type": "address" }, { "name": "classId", "type": "uint64" }, { "name": "flags", "type": "uint8" }, { "name": "round", "type": "uint64" }, { "name": "timestamp", "type": "uint64" }], "BadgeKey": [{ "name": "holder", "type": "address" }, { "name": "asset", "type": "uint64" }], "BadgeView": [{ "name": "exists", "type": "bool" }, { "name": "issuer", "type": "address" }, { "name": "classId", "type": "uint64" }, { "name": "flags", "type": "uint8" }, { "name": "round", "type": "uint64" }, { "name": "timestamp", "type": "uint64" }] }, "methods": [{ "name": "create", "args": [{ "type": "uint64", "name": "registry" }], "returns": { "type": "void" }, "actions": { "create": ["NoOp"], "call": [] }, "readonly": false, "events": [], "recommendations": {} }, { "name": "grant", "args": [{ "type": "pay", "name": "payment" }, { "type": "uint64", "name": "asset" }, { "type": "address", "name": "holder" }, { "type": "uint64", "name": "classId" }, { "type": "bool", "name": "permanent" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Put a badge the sender minted into this vault for `holder`. The vault opts in to `asset`; the\ntransaction right after this call must send it the one unit. Takes a deposit of exactly\n`grantCost`.\n\nThe asset must be the sender's own (the sender is its creator), a single unit with no decimals,\nand have no freeze or clawback address, so that once it is here only this vault can move it.\nIts metadata hash must be a design of the sender's that the DAO approved in the registry.", "events": [{ "name": "BadgeGranted", "args": [{ "type": "uint64", "name": "asset" }, { "type": "address", "name": "holder" }, { "type": "address", "name": "issuer" }, { "type": "uint64", "name": "classId" }, { "type": "uint8", "name": "flags" }] }], "recommendations": {} }, { "name": "revoke", "args": [{ "type": "address", "name": "holder" }, { "type": "uint64", "name": "asset" }], "returns": { "type": "uint64" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Revoke a revocable badge the sender issued: the NFT and the deposit go back to the sender.", "events": [{ "name": "BadgeRevoked", "args": [{ "type": "uint64", "name": "asset" }, { "type": "address", "name": "holder" }, { "type": "address", "name": "issuer" }] }], "recommendations": {} }, { "name": "makePermanent", "args": [{ "type": "address", "name": "holder" }, { "type": "uint64", "name": "asset" }], "returns": { "type": "void" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": false, "desc": "Turn a revocable badge the sender issued into a permanent one.", "events": [{ "name": "BadgeChanged", "args": [{ "type": "uint64", "name": "asset" }, { "type": "address", "name": "holder" }, { "type": "uint8", "name": "flags" }] }], "recommendations": {} }, { "name": "grantCost", "args": [], "returns": { "type": "uint64" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "desc": "The deposit `grant` takes: the badge box and the vault's opt-in to the asset.", "events": [], "recommendations": {} }, { "name": "getBadge", "args": [{ "type": "address", "name": "holder" }, { "type": "uint64", "name": "asset" }], "returns": { "type": "(bool,address,uint64,uint8,uint64,uint64)", "struct": "BadgeView" }, "actions": { "create": [], "call": ["NoOp"] }, "readonly": true, "events": [], "recommendations": {} }], "arcs": [22, 28], "desc": "Badge vault: on-chain labels. Any account or app (the issuer) can label any account (the holder)\nwith a badge NFT that this vault keeps on the holder's behalf.\n\nA badge is a 1-of-1 ASA that its issuer mints (the issuer is its creator) and sends here. It\nmust have no freeze or clawback address, which can never be added later, so once it is here only\nthis vault can move it. The only way out is a revocation, which sends it back to its issuer; it\nnever reaches another account.\n\nBadges are 3D pins. A contract cannot open the files, so the vault takes only NFTs whose metadata\nhash is a design of the issuer that the Akita DAO approved in the BadgeRegistry, which it asks\non every grant.\n\nTwo modes, chosen per badge by the issuer:\n - Revocable (\"semi soul-bound\"): only the issuer that granted it can revoke it.\n - Permanent (soul-bound): nobody can remove it, the issuer included.\nAn issuer can turn a revocable badge permanent, never the reverse.\n\nA label is the issuer's statement about the holder, so the holder has no say: no opt-in, and no\nway to remove or hide a badge. Which issuers' labels to trust or show is up to clients, for\nexample the registry's listed issuers.\n\nThis app can never be updated or deleted: no method accepts UpdateApplication or\nDeleteApplication. A permanent badge is only permanent because of that. Only `grant` reads\nanother app (the registry, which the DAO can upgrade); revoking and making permanent read\nnothing, so neither the DAO nor the registry can remove a badge or change its mode.\n\nDeposits: every box and badge MBR is measured from this app's own minimum balance and paid by a\npayment argument of exactly that amount (zero when nothing grows). The deposit owner is a role:\nthe issuer of a badge, for its box and asset. Refunds go to the issuer, or\nto the sender when the owner's account is closed and the refund is below the minimum balance.", "networks": {}, "state": { "schema": { "global": { "ints": 1, "bytes": 0 }, "local": { "ints": 0, "bytes": 0 } }, "keys": { "global": { "registry": { "keyType": "AVMString", "valueType": "AVMUint64", "key": "cmVnaXN0cnk=", "desc": "The BadgeRegistry whose approved designs this vault takes. Set once, at creation." } }, "local": {}, "box": {} }, "maps": { "global": {}, "local": {}, "box": { "badges": { "keyType": "BadgeKey", "valueType": "BadgeInfo", "prefix": "Yg==" } } } }, "bareActions": { "create": [], "call": [] }, "sourceInfo": { "approval": { "sourceInfo": [{ "pc": [969, 1042], "errorMessage": "Box must have value" }, { "pc": [347], "errorMessage": "Bytes has valid prefix" }, { "pc": [214], "errorMessage": "ERR:errBgBa" }, { "pc": [566], "errorMessage": "ERR:errBgBp" }, { "pc": [294], "errorMessage": "ERR:errBgBs" }, { "pc": [371], "errorMessage": "ERR:errBgNa" }, { "pc": [1040], "errorMessage": "ERR:errBgNb" }, { "pc": [637, 797], "errorMessage": "ERR:errBgNi" }, { "pc": [414, 466], "errorMessage": "ERR:errBgNt" }, { "pc": [649, 810], "errorMessage": "ERR:errBgPm" }, { "pc": [307], "errorMessage": "Length must be 32" }, { "pc": [379, 525, 654, 693], "errorMessage": "account funded" }, { "pc": [219, 230, 240, 248, 259, 302], "errorMessage": "asset exists" }, { "pc": [311], "errorMessage": "check GlobalState exists" }, { "pc": [191], "errorMessage": "invalid number of bytes for arc4.bool" }, { "pc": [172, 608, 769, 879], "errorMessage": "invalid number of bytes for arc4.static_array<arc4.uint8, 32>" }, { "pc": [133, 160, 180, 616, 777, 887], "errorMessage": "invalid number of bytes for arc4.uint64" }, { "pc": [352], "errorMessage": "invalid number of bytes for bool" }, { "pc": [475, 818], "errorMessage": "overflow" }, { "pc": [423], "errorMessage": "transaction type is axfer" }, { "pc": [152], "errorMessage": "transaction type is pay" }], "pcOffsetMethod": "none" }, "clear": { "sourceInfo": [], "pcOffsetMethod": "none" } }, "source": { "approval": "I3ByYWdtYSB2ZXJzaW9uIDEzCiNwcmFnbWEgdHlwZXRyYWNrIGZhbHNlCiNwcmFnbWEgYXV0b3NhbHQgZmFsc2UKCi8vIEBhbGdvcmFuZGZvdW5kYXRpb24vYWxnb3JhbmQtdHlwZXNjcmlwdC9hcmM0L2luZGV4LmQudHM6OkNvbnRyYWN0LmFwcHJvdmFsUHJvZ3JhbSgpIC0+IHVpbnQ2NDoKbWFpbjoKICAgIGludGNibG9jayAxIDAgOCAzMgogICAgYnl0ZWNibG9jayAiYiIgMHgxNTFmN2M3NSAicmVnaXN0cnkiICJFUlI6ZXJyQmdOdCIgIkVSUjplcnJCZ05pIiAiRVJSOmVyckJnUG0iCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6NzQtNzUKICAgIC8vIEBjb250cmFjdCh7IGF2bVZlcnNpb246IDEzIH0pCiAgICAvLyBleHBvcnQgY2xhc3MgQmFkZ2VWYXVsdCBleHRlbmRzIENvbnRyYWN0IHsKICAgIHR4biBPbkNvbXBsZXRpb24KICAgICEKICAgIGFzc2VydAogICAgdHhuIEFwcGxpY2F0aW9uSUQKICAgIGJ6IG1haW5fY3JlYXRlX05vT3BAOQogICAgcHVzaGJ5dGVzcyAweGYxMzIxNTE2IDB4MjFiZGNlYWYgMHhlYTk2Mzk1NCAweDgzZGM0NzNiIDB4ODg0YmE2MTkgLy8gbWV0aG9kICJncmFudChwYXksdWludDY0LGFkZHJlc3MsdWludDY0LGJvb2wpdm9pZCIsIG1ldGhvZCAicmV2b2tlKGFkZHJlc3MsdWludDY0KXVpbnQ2NCIsIG1ldGhvZCAibWFrZVBlcm1hbmVudChhZGRyZXNzLHVpbnQ2NCl2b2lkIiwgbWV0aG9kICJncmFudENvc3QoKXVpbnQ2NCIsIG1ldGhvZCAiZ2V0QmFkZ2UoYWRkcmVzcyx1aW50NjQpKGJvb2wsYWRkcmVzcyx1aW50NjQsdWludDgsdWludDY0LHVpbnQ2NCkiCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAwCiAgICBtYXRjaCBncmFudCByZXZva2UgbWFrZVBlcm1hbmVudCBncmFudENvc3QgZ2V0QmFkZ2UKICAgIGVycgoKbWFpbl9jcmVhdGVfTm9PcEA5OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjc0LTc1CiAgICAvLyBAY29udHJhY3QoeyBhdm1WZXJzaW9uOiAxMyB9KQogICAgLy8gZXhwb3J0IGNsYXNzIEJhZGdlVmF1bHQgZXh0ZW5kcyBDb250cmFjdCB7CiAgICBwdXNoYnl0ZXMgMHgyNDBkMmY2NyAvLyBtZXRob2QgImNyZWF0ZSh1aW50NjQpdm9pZCIKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDAKICAgIG1hdGNoIGNyZWF0ZQogICAgZXJyCgoKLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjpCYWRnZVZhdWx0LmNyZWF0ZVtyb3V0aW5nXSgpIC0+IHZvaWQ6CmNyZWF0ZToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo4MgogICAgLy8gQGFiaW1ldGhvZCh7IG9uQ3JlYXRlOiAncmVxdWlyZScgfSkKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDEKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzIgLy8gOAogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC51aW50NjQKICAgIGJ0b2kKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo3OAogICAgLy8gcmVnaXN0cnkgPSBHbG9iYWxTdGF0ZTxBcHBsaWNhdGlvbj4oeyBrZXk6IEJhZGdlVmF1bHRHbG9iYWxTdGF0ZUtleVJlZ2lzdHJ5IH0pCiAgICBieXRlY18yIC8vICJyZWdpc3RyeSIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo4NAogICAgLy8gdGhpcy5yZWdpc3RyeS52YWx1ZSA9IEFwcGxpY2F0aW9uKHJlZ2lzdHJ5KQogICAgc3dhcAogICAgYXBwX2dsb2JhbF9wdXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo4MgogICAgLy8gQGFiaW1ldGhvZCh7IG9uQ3JlYXRlOiAncmVxdWlyZScgfSkKICAgIGludGNfMCAvLyAxCiAgICByZXR1cm4KCgovLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6OkJhZGdlVmF1bHQuZ3JhbnRbcm91dGluZ10oKSAtPiB2b2lkOgpncmFudDoKICAgIHB1c2hieXRlcyAiIgogICAgZHVwCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6OTgKICAgIC8vIEBhYmltZXRob2QoKQogICAgdHhuIEdyb3VwSW5kZXgKICAgIGludGNfMCAvLyAxCiAgICAtCiAgICBkdXAKICAgIGd0eG5zIFR5cGVFbnVtCiAgICBpbnRjXzAgLy8gcGF5CiAgICA9PQogICAgYXNzZXJ0IC8vIHRyYW5zYWN0aW9uIHR5cGUgaXMgcGF5CiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18yIC8vIDgKICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQudWludDY0CiAgICBidG9pCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAyCiAgICBkdXAKICAgIGNvdmVyIDIKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzMgLy8gMzIKICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuc3RhdGljX2FycmF5PGFyYzQudWludDgsIDMyPgogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMwogICAgZHVwCiAgICBsZW4KICAgIGludGNfMiAvLyA4CiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnVpbnQ2NAogICAgYnRvaQogICAgY292ZXIgMgogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgNAogICAgZHVwCiAgICBsZW4KICAgIGludGNfMCAvLyAxCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LmJvb2wKICAgIGludGNfMSAvLyAwCiAgICBnZXRiaXQKICAgIHN3YXAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMDAKICAgIC8vIGxvZ2dlZEFzc2VydChob2xkZXIgIT09IEdsb2JhbC56ZXJvQWRkcmVzcywgZXJyQmFkQXJndW1lbnQpCiAgICBnbG9iYWwgWmVyb0FkZHJlc3MKICAgICE9CiAgICBibnogZ3JhbnRfYWZ0ZXJfYXNzZXJ0QDMKICAgIHB1c2hieXRlcyAiRVJSOmVyckJnQmEiCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyQmdCYQoKZ3JhbnRfYWZ0ZXJfYXNzZXJ0QDM6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTAyCiAgICAvLyBhc3NldC5jcmVhdG9yID09PSBUeG4uc2VuZGVyICYmCiAgICBkaWcgMQogICAgYXNzZXRfcGFyYW1zX2dldCBBc3NldENyZWF0b3IKICAgIGFzc2VydCAvLyBhc3NldCBleGlzdHMKICAgIHR4biBTZW5kZXIKICAgID09CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTAyLTEwMwogICAgLy8gYXNzZXQuY3JlYXRvciA9PT0gVHhuLnNlbmRlciAmJgogICAgLy8gICBhc3NldC50b3RhbCA9PT0gMSAmJgogICAgYnogZ3JhbnRfYm9vbF9mYWxzZUAxMAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEwMwogICAgLy8gYXNzZXQudG90YWwgPT09IDEgJiYKICAgIGRpZyAxCiAgICBhc3NldF9wYXJhbXNfZ2V0IEFzc2V0VG90YWwKICAgIGFzc2VydCAvLyBhc3NldCBleGlzdHMKICAgIGludGNfMCAvLyAxCiAgICA9PQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEwMi0xMDMKICAgIC8vIGFzc2V0LmNyZWF0b3IgPT09IFR4bi5zZW5kZXIgJiYKICAgIC8vICAgYXNzZXQudG90YWwgPT09IDEgJiYKICAgIGJ6IGdyYW50X2Jvb2xfZmFsc2VAMTAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMDQKICAgIC8vIGFzc2V0LmRlY2ltYWxzID09PSAwICYmCiAgICBkaWcgMQogICAgYXNzZXRfcGFyYW1zX2dldCBBc3NldERlY2ltYWxzCiAgICBhc3NlcnQgLy8gYXNzZXQgZXhpc3RzCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTAyLTEwNAogICAgLy8gYXNzZXQuY3JlYXRvciA9PT0gVHhuLnNlbmRlciAmJgogICAgLy8gICBhc3NldC50b3RhbCA9PT0gMSAmJgogICAgLy8gICBhc3NldC5kZWNpbWFscyA9PT0gMCAmJgogICAgYm56IGdyYW50X2Jvb2xfZmFsc2VAMTAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMDUKICAgIC8vIGFzc2V0LmZyZWV6ZSA9PT0gR2xvYmFsLnplcm9BZGRyZXNzICYmCiAgICBkaWcgMQogICAgYXNzZXRfcGFyYW1zX2dldCBBc3NldEZyZWV6ZQogICAgYXNzZXJ0IC8vIGFzc2V0IGV4aXN0cwogICAgZ2xvYmFsIFplcm9BZGRyZXNzCiAgICA9PQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEwMi0xMDUKICAgIC8vIGFzc2V0LmNyZWF0b3IgPT09IFR4bi5zZW5kZXIgJiYKICAgIC8vICAgYXNzZXQudG90YWwgPT09IDEgJiYKICAgIC8vICAgYXNzZXQuZGVjaW1hbHMgPT09IDAgJiYKICAgIC8vICAgYXNzZXQuZnJlZXplID09PSBHbG9iYWwuemVyb0FkZHJlc3MgJiYKICAgIGJ6IGdyYW50X2Jvb2xfZmFsc2VAMTAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMDYKICAgIC8vIGFzc2V0LmNsYXdiYWNrID09PSBHbG9iYWwuemVyb0FkZHJlc3MgJiYKICAgIGRpZyAxCiAgICBhc3NldF9wYXJhbXNfZ2V0IEFzc2V0Q2xhd2JhY2sKICAgIGFzc2VydCAvLyBhc3NldCBleGlzdHMKICAgIGdsb2JhbCBaZXJvQWRkcmVzcwogICAgPT0KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMDItMTA2CiAgICAvLyBhc3NldC5jcmVhdG9yID09PSBUeG4uc2VuZGVyICYmCiAgICAvLyAgIGFzc2V0LnRvdGFsID09PSAxICYmCiAgICAvLyAgIGFzc2V0LmRlY2ltYWxzID09PSAwICYmCiAgICAvLyAgIGFzc2V0LmZyZWV6ZSA9PT0gR2xvYmFsLnplcm9BZGRyZXNzICYmCiAgICAvLyAgIGFzc2V0LmNsYXdiYWNrID09PSBHbG9iYWwuemVyb0FkZHJlc3MgJiYKICAgIGJ6IGdyYW50X2Jvb2xfZmFsc2VAMTAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMDcKICAgIC8vICFHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcy5pc09wdGVkSW4oYXNzZXQpLAogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGRpZyAyCiAgICBhc3NldF9ob2xkaW5nX2dldCBBc3NldEJhbGFuY2UKICAgIGJ1cnkgMQogICAgYm56IGdyYW50X2Jvb2xfZmFsc2VAMTAKICAgIGludGNfMCAvLyAxCgpncmFudF9ib29sX21lcmdlQDExOgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEwMS0xMDkKICAgIC8vIGxvZ2dlZEFzc2VydCgKICAgIC8vICAgYXNzZXQuY3JlYXRvciA9PT0gVHhuLnNlbmRlciAmJgogICAgLy8gICAgIGFzc2V0LnRvdGFsID09PSAxICYmCiAgICAvLyAgICAgYXNzZXQuZGVjaW1hbHMgPT09IDAgJiYKICAgIC8vICAgICBhc3NldC5mcmVlemUgPT09IEdsb2JhbC56ZXJvQWRkcmVzcyAmJgogICAgLy8gICAgIGFzc2V0LmNsYXdiYWNrID09PSBHbG9iYWwuemVyb0FkZHJlc3MgJiYKICAgIC8vICAgICAhR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MuaXNPcHRlZEluKGFzc2V0KSwKICAgIC8vICAgZXJyQmFkQXNzZXQsCiAgICAvLyApCiAgICBibnogZ3JhbnRfYWZ0ZXJfYXNzZXJ0QDEzCiAgICBwdXNoYnl0ZXMgIkVSUjplcnJCZ0JzIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnQnMKCmdyYW50X2FmdGVyX2Fzc2VydEAxMzoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMTAtMTE0CiAgICAvLyBjb25zdCBhcHByb3ZlZCA9IGFiaUNhbGw8dHlwZW9mIEJhZGdlUmVnaXN0cnkucHJvdG90eXBlLmlzQXBwcm92ZWREZXNpZ24+KHsKICAgIC8vICAgYXBwSWQ6IHRoaXMucmVnaXN0cnkudmFsdWUsCiAgICAvLyAgIGFyZ3M6IFtUeG4uc2VuZGVyLCBhc3NldC5tZXRhZGF0YUhhc2gudG9GaXhlZCh7IGxlbmd0aDogMzIgfSldLAogICAgLy8gICBmZWU6IDAsCiAgICAvLyB9KS5yZXR1cm5WYWx1ZQogICAgaXR4bl9iZWdpbgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjExMgogICAgLy8gYXJnczogW1R4bi5zZW5kZXIsIGFzc2V0Lm1ldGFkYXRhSGFzaC50b0ZpeGVkKHsgbGVuZ3RoOiAzMiB9KV0sCiAgICB0eG4gU2VuZGVyCiAgICBkaWcgMgogICAgYXNzZXRfcGFyYW1zX2dldCBBc3NldE1ldGFkYXRhSGFzaAogICAgYXNzZXJ0IC8vIGFzc2V0IGV4aXN0cwogICAgZHVwCiAgICBsZW4KICAgIGludGNfMyAvLyAzMgogICAgPT0KICAgIGFzc2VydCAvLyBMZW5ndGggbXVzdCBiZSAzMgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjExMQogICAgLy8gYXBwSWQ6IHRoaXMucmVnaXN0cnkudmFsdWUsCiAgICBpbnRjXzEgLy8gMAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjc4CiAgICAvLyByZWdpc3RyeSA9IEdsb2JhbFN0YXRlPEFwcGxpY2F0aW9uPih7IGtleTogQmFkZ2VWYXVsdEdsb2JhbFN0YXRlS2V5UmVnaXN0cnkgfSkKICAgIGJ5dGVjXzIgLy8gInJlZ2lzdHJ5IgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjExMQogICAgLy8gYXBwSWQ6IHRoaXMucmVnaXN0cnkudmFsdWUsCiAgICBhcHBfZ2xvYmFsX2dldF9leAogICAgYXNzZXJ0IC8vIGNoZWNrIEdsb2JhbFN0YXRlIGV4aXN0cwogICAgaXR4bl9maWVsZCBBcHBsaWNhdGlvbklECiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTEwLTExNAogICAgLy8gY29uc3QgYXBwcm92ZWQgPSBhYmlDYWxsPHR5cGVvZiBCYWRnZVJlZ2lzdHJ5LnByb3RvdHlwZS5pc0FwcHJvdmVkRGVzaWduPih7CiAgICAvLyAgIGFwcElkOiB0aGlzLnJlZ2lzdHJ5LnZhbHVlLAogICAgLy8gICBhcmdzOiBbVHhuLnNlbmRlciwgYXNzZXQubWV0YWRhdGFIYXNoLnRvRml4ZWQoeyBsZW5ndGg6IDMyIH0pXSwKICAgIC8vICAgZmVlOiAwLAogICAgLy8gfSkucmV0dXJuVmFsdWUKICAgIHB1c2hieXRlcyAweGNiZDg4YjEwIC8vIG1ldGhvZCAiaXNBcHByb3ZlZERlc2lnbihhZGRyZXNzLGJ5dGVbMzJdKWJvb2wiCiAgICBpdHhuX2ZpZWxkIEFwcGxpY2F0aW9uQXJncwogICAgc3dhcAogICAgaXR4bl9maWVsZCBBcHBsaWNhdGlvbkFyZ3MKICAgIGl0eG5fZmllbGQgQXBwbGljYXRpb25BcmdzCiAgICBwdXNoaW50IDYgLy8gYXBwbAogICAgaXR4bl9maWVsZCBUeXBlRW51bQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjExMwogICAgLy8gZmVlOiAwLAogICAgaW50Y18xIC8vIDAKICAgIGl0eG5fZmllbGQgRmVlCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTEwLTExNAogICAgLy8gY29uc3QgYXBwcm92ZWQgPSBhYmlDYWxsPHR5cGVvZiBCYWRnZVJlZ2lzdHJ5LnByb3RvdHlwZS5pc0FwcHJvdmVkRGVzaWduPih7CiAgICAvLyAgIGFwcElkOiB0aGlzLnJlZ2lzdHJ5LnZhbHVlLAogICAgLy8gICBhcmdzOiBbVHhuLnNlbmRlciwgYXNzZXQubWV0YWRhdGFIYXNoLnRvRml4ZWQoeyBsZW5ndGg6IDMyIH0pXSwKICAgIC8vICAgZmVlOiAwLAogICAgLy8gfSkucmV0dXJuVmFsdWUKICAgIGl0eG5fc3VibWl0CiAgICBpdHhuIExhc3RMb2cKICAgIGR1cAogICAgZXh0cmFjdCA0IDAKICAgIHN3YXAKICAgIGV4dHJhY3QgMCA0CiAgICBieXRlY18xIC8vIDB4MTUxZjdjNzUKICAgID09CiAgICBhc3NlcnQgLy8gQnl0ZXMgaGFzIHZhbGlkIHByZWZpeAogICAgZHVwCiAgICBsZW4KICAgIGludGNfMCAvLyAxCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBib29sCiAgICBpbnRjXzEgLy8gMAogICAgZ2V0Yml0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTE1CiAgICAvLyBsb2dnZWRBc3NlcnQoYXBwcm92ZWQsIGVyck5vdEFwcHJvdmVkKQogICAgYm56IGdyYW50X2FmdGVyX2Fzc2VydEAxNgogICAgcHVzaGJ5dGVzICJFUlI6ZXJyQmdOYSIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ05hCgpncmFudF9hZnRlcl9hc3NlcnRAMTY6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjE2CiAgICAvLyByZXR1cm4gR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MubWluQmFsYW5jZQogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0TWluQmFsYW5jZQogICAgc3dhcAogICAgY292ZXIgNQogICAgYXNzZXJ0IC8vIGFjY291bnQgZnVuZGVkCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTE4CiAgICAvLyBpdHhuLmFzc2V0VHJhbnNmZXIoeyB4ZmVyQXNzZXQ6IGFzc2V0LCBhc3NldFJlY2VpdmVyOiBHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcywgYXNzZXRBbW91bnQ6IDAsIGZlZTogMCB9KS5zdWJtaXQoKQogICAgaXR4bl9iZWdpbgogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGludGNfMSAvLyAwCiAgICBpdHhuX2ZpZWxkIEFzc2V0QW1vdW50CiAgICBpdHhuX2ZpZWxkIEFzc2V0UmVjZWl2ZXIKICAgIGRpZyAxCiAgICBpdHhuX2ZpZWxkIFhmZXJBc3NldAogICAgcHVzaGludCA0CiAgICBpdHhuX2ZpZWxkIFR5cGVFbnVtCiAgICBpbnRjXzEgLy8gMAogICAgaXR4bl9maWVsZCBGZWUKICAgIGl0eG5fc3VibWl0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTIwCiAgICAvLyBjb25zdCBuZXh0OiB1aW50NjQgPSBUeG4uZ3JvdXBJbmRleCArIDEKICAgIHR4biBHcm91cEluZGV4CiAgICBpbnRjXzAgLy8gMQogICAgKwogICAgZHVwCiAgICBidXJ5IDgKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMjEKICAgIC8vIGxvZ2dlZEFzc2VydChuZXh0IDwgR2xvYmFsLmdyb3VwU2l6ZSwgZXJyTm9UcmFuc2ZlcikKICAgIGdsb2JhbCBHcm91cFNpemUKICAgIDwKICAgIGJueiBncmFudF9hZnRlcl9hc3NlcnRAMTkKICAgIGJ5dGVjXzMgLy8gIkVSUjplcnJCZ050IgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnTnQKCmdyYW50X2FmdGVyX2Fzc2VydEAxOToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMjIKICAgIC8vIGNvbnN0IHRyYW5zZmVyID0gZ3R4bi5Bc3NldFRyYW5zZmVyVHhuKG5leHQpCiAgICBkaWcgNgogICAgZHVwCiAgICBndHhucyBUeXBlRW51bQogICAgcHVzaGludCA0IC8vIGF4ZmVyCiAgICA9PQogICAgYXNzZXJ0IC8vIHRyYW5zYWN0aW9uIHR5cGUgaXMgYXhmZXIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMjQKICAgIC8vIHRyYW5zZmVyLnhmZXJBc3NldCA9PT0gYXNzZXQgJiYKICAgIGd0eG5zIFhmZXJBc3NldAogICAgZGlnIDIKICAgID09CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTI0LTEyNQogICAgLy8gdHJhbnNmZXIueGZlckFzc2V0ID09PSBhc3NldCAmJgogICAgLy8gICB0cmFuc2Zlci5hc3NldEFtb3VudCA9PT0gMSAmJgogICAgYnogZ3JhbnRfYm9vbF9mYWxzZUAyNAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEyNQogICAgLy8gdHJhbnNmZXIuYXNzZXRBbW91bnQgPT09IDEgJiYKICAgIGRpZyA2CiAgICBndHhucyBBc3NldEFtb3VudAogICAgaW50Y18wIC8vIDEKICAgID09CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTI0LTEyNQogICAgLy8gdHJhbnNmZXIueGZlckFzc2V0ID09PSBhc3NldCAmJgogICAgLy8gICB0cmFuc2Zlci5hc3NldEFtb3VudCA9PT0gMSAmJgogICAgYnogZ3JhbnRfYm9vbF9mYWxzZUAyNAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEyNgogICAgLy8gdHJhbnNmZXIuYXNzZXRSZWNlaXZlciA9PT0gR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MgJiYKICAgIGRpZyA2CiAgICBndHhucyBBc3NldFJlY2VpdmVyCiAgICBnbG9iYWwgQ3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcwogICAgPT0KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMjQtMTI2CiAgICAvLyB0cmFuc2Zlci54ZmVyQXNzZXQgPT09IGFzc2V0ICYmCiAgICAvLyAgIHRyYW5zZmVyLmFzc2V0QW1vdW50ID09PSAxICYmCiAgICAvLyAgIHRyYW5zZmVyLmFzc2V0UmVjZWl2ZXIgPT09IEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzICYmCiAgICBieiBncmFudF9ib29sX2ZhbHNlQDI0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTI3CiAgICAvLyB0cmFuc2Zlci5hc3NldENsb3NlVG8gPT09IEdsb2JhbC56ZXJvQWRkcmVzcywKICAgIGRpZyA2CiAgICBndHhucyBBc3NldENsb3NlVG8KICAgIGdsb2JhbCBaZXJvQWRkcmVzcwogICAgPT0KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMjQtMTI3CiAgICAvLyB0cmFuc2Zlci54ZmVyQXNzZXQgPT09IGFzc2V0ICYmCiAgICAvLyAgIHRyYW5zZmVyLmFzc2V0QW1vdW50ID09PSAxICYmCiAgICAvLyAgIHRyYW5zZmVyLmFzc2V0UmVjZWl2ZXIgPT09IEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzICYmCiAgICAvLyAgIHRyYW5zZmVyLmFzc2V0Q2xvc2VUbyA9PT0gR2xvYmFsLnplcm9BZGRyZXNzLAogICAgYnogZ3JhbnRfYm9vbF9mYWxzZUAyNAogICAgaW50Y18wIC8vIDEKCmdyYW50X2Jvb2xfbWVyZ2VAMjU6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTIzLTEyOQogICAgLy8gbG9nZ2VkQXNzZXJ0KAogICAgLy8gICB0cmFuc2Zlci54ZmVyQXNzZXQgPT09IGFzc2V0ICYmCiAgICAvLyAgICAgdHJhbnNmZXIuYXNzZXRBbW91bnQgPT09IDEgJiYKICAgIC8vICAgICB0cmFuc2Zlci5hc3NldFJlY2VpdmVyID09PSBHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcyAmJgogICAgLy8gICAgIHRyYW5zZmVyLmFzc2V0Q2xvc2VUbyA9PT0gR2xvYmFsLnplcm9BZGRyZXNzLAogICAgLy8gICBlcnJOb1RyYW5zZmVyLAogICAgLy8gKQogICAgYm56IGdyYW50X2FmdGVyX2Fzc2VydEAyNwogICAgYnl0ZWNfMyAvLyAiRVJSOmVyckJnTnQiCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyQmdOdAoKZ3JhbnRfYWZ0ZXJfYXNzZXJ0QDI3OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEzMwogICAgLy8gaXNzdWVyOiBUeG4uc2VuZGVyLAogICAgdHhuIFNlbmRlcgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEzNQogICAgLy8gZmxhZ3M6IG5ldyBVaW50OChmbGFncyksCiAgICBzd2FwCiAgICBpdG9iCiAgICBkdXAKICAgIGJpdGxlbgogICAgaW50Y18yIC8vIDgKICAgIDw9CiAgICBhc3NlcnQgLy8gb3ZlcmZsb3cKICAgIGV4dHJhY3QgNyAxCiAgICBkdXAKICAgIGNvdmVyIDUKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMzYKICAgIC8vIHJvdW5kOiBHbG9iYWwucm91bmQsCiAgICBnbG9iYWwgUm91bmQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMzcKICAgIC8vIHRpbWVzdGFtcDogR2xvYmFsLmxhdGVzdFRpbWVzdGFtcCwKICAgIGdsb2JhbCBMYXRlc3RUaW1lc3RhbXAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxMzItMTM4CiAgICAvLyB0aGlzLmJhZGdlcyh7IGhvbGRlciwgYXNzZXQ6IGFzc2V0LmlkIH0pLnZhbHVlID0gewogICAgLy8gICBpc3N1ZXI6IFR4bi5zZW5kZXIsCiAgICAvLyAgIGNsYXNzSWQsCiAgICAvLyAgIGZsYWdzOiBuZXcgVWludDgoZmxhZ3MpLAogICAgLy8gICByb3VuZDogR2xvYmFsLnJvdW5kLAogICAgLy8gICB0aW1lc3RhbXA6IEdsb2JhbC5sYXRlc3RUaW1lc3RhbXAsCiAgICAvLyB9CiAgICB1bmNvdmVyIDUKICAgIGl0b2IKICAgIGR1cAogICAgY292ZXIgNQogICAgdW5jb3ZlciA0CiAgICBzd2FwCiAgICBjb25jYXQKICAgIHVuY292ZXIgMwogICAgY29uY2F0CiAgICB1bmNvdmVyIDIKICAgIGl0b2IKICAgIGNvbmNhdAogICAgc3dhcAogICAgaXRvYgogICAgY29uY2F0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTMyCiAgICAvLyB0aGlzLmJhZGdlcyh7IGhvbGRlciwgYXNzZXQ6IGFzc2V0LmlkIH0pLnZhbHVlID0gewogICAgdW5jb3ZlciAyCiAgICBpdG9iCiAgICBkdXAKICAgIGNvdmVyIDIKICAgIGRpZyA0CiAgICBzd2FwCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo3NgogICAgLy8gYmFkZ2VzID0gQm94TWFwPEJhZGdlS2V5LCBCYWRnZUluZm8+KHsga2V5UHJlZml4OiBCYWRnZVZhdWx0Qm94UHJlZml4QmFkZ2VzIH0pCiAgICBieXRlY18wIC8vICJiIgogICAgc3dhcAogICAgY29uY2F0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTMyLTEzOAogICAgLy8gdGhpcy5iYWRnZXMoeyBob2xkZXIsIGFzc2V0OiBhc3NldC5pZCB9KS52YWx1ZSA9IHsKICAgIC8vICAgaXNzdWVyOiBUeG4uc2VuZGVyLAogICAgLy8gICBjbGFzc0lkLAogICAgLy8gICBmbGFnczogbmV3IFVpbnQ4KGZsYWdzKSwKICAgIC8vICAgcm91bmQ6IEdsb2JhbC5yb3VuZCwKICAgIC8vICAgdGltZXN0YW1wOiBHbG9iYWwubGF0ZXN0VGltZXN0YW1wLAogICAgLy8gfQogICAgc3dhcAogICAgYm94X3B1dAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjIxNgogICAgLy8gcmV0dXJuIEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzLm1pbkJhbGFuY2UKICAgIGdsb2JhbCBDdXJyZW50QXBwbGljYXRpb25BZGRyZXNzCiAgICBhY2N0X3BhcmFtc19nZXQgQWNjdE1pbkJhbGFuY2UKICAgIGFzc2VydCAvLyBhY2NvdW50IGZ1bmRlZAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjEzOQogICAgLy8gdGhpcy5jaGVja1BheW1lbnQocGF5bWVudCwgdGhpcy5hcHBNaW5CYWxhbmNlKCkgLSBiZWZvcmUpCiAgICB1bmNvdmVyIDUKICAgIC0KICAgIGJ1cnkgNwogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjIyMAogICAgLy8gbG9nZ2VkQXNzZXJ0KHBheW1lbnQucmVjZWl2ZXIgPT09IEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzICYmIHBheW1lbnQuYW1vdW50ID09PSBhbW91bnQsIGVyckJhZFBheW1lbnQpCiAgICBkaWcgNAogICAgZ3R4bnMgUmVjZWl2ZXIKICAgIGdsb2JhbCBDdXJyZW50QXBwbGljYXRpb25BZGRyZXNzCiAgICA9PQogICAgYnogZ3JhbnRfYm9vbF9mYWxzZUAzMQogICAgZGlnIDQKICAgIGd0eG5zIEFtb3VudAogICAgZGlnIDcKICAgID09CiAgICBieiBncmFudF9ib29sX2ZhbHNlQDMxCiAgICBpbnRjXzAgLy8gMQoKZ3JhbnRfYm9vbF9tZXJnZUAzMjoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoyMjAKICAgIC8vIGxvZ2dlZEFzc2VydChwYXltZW50LnJlY2VpdmVyID09PSBHbG9iYWwuY3VycmVudEFwcGxpY2F0aW9uQWRkcmVzcyAmJiBwYXltZW50LmFtb3VudCA9PT0gYW1vdW50LCBlcnJCYWRQYXltZW50KQogICAgYm56IGdyYW50X2FmdGVyX2Fzc2VydEAzNAogICAgcHVzaGJ5dGVzICJFUlI6ZXJyQmdCcCIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ0JwCgpncmFudF9hZnRlcl9hc3NlcnRAMzQ6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTQxCiAgICAvLyBlbWl0PEJhZGdlR3JhbnRlZD4oeyBhc3NldDogYXNzZXQuaWQsIGhvbGRlciwgaXNzdWVyOiBUeG4uc2VuZGVyLCBjbGFzc0lkLCBmbGFnczogbmV3IFVpbnQ4KGZsYWdzKSB9KQogICAgdHhuIFNlbmRlcgogICAgc3dhcAogICAgdW5jb3ZlciAzCiAgICBjb25jYXQKICAgIHN3YXAKICAgIGNvbmNhdAogICAgc3dhcAogICAgY29uY2F0CiAgICBzd2FwCiAgICBjb25jYXQKICAgIHB1c2hieXRlcyAweDI2MTMzMWM0IC8vIG1ldGhvZCAiQmFkZ2VHcmFudGVkKHVpbnQ2NCxhZGRyZXNzLGFkZHJlc3MsdWludDY0LHVpbnQ4KSIKICAgIHN3YXAKICAgIGNvbmNhdAogICAgbG9nCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6OTgKICAgIC8vIEBhYmltZXRob2QoKQogICAgaW50Y18wIC8vIDEKICAgIHJldHVybgoKZ3JhbnRfYm9vbF9mYWxzZUAzMToKICAgIGludGNfMSAvLyAwCiAgICBiIGdyYW50X2Jvb2xfbWVyZ2VAMzIKCmdyYW50X2Jvb2xfZmFsc2VAMjQ6CiAgICBpbnRjXzEgLy8gMAogICAgYiBncmFudF9ib29sX21lcmdlQDI1CgpncmFudF9ib29sX2ZhbHNlQDEwOgogICAgaW50Y18xIC8vIDAKICAgIGIgZ3JhbnRfYm9vbF9tZXJnZUAxMQoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo6QmFkZ2VWYXVsdC5yZXZva2Vbcm91dGluZ10oKSAtPiB2b2lkOgpyZXZva2U6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTQ1CiAgICAvLyBAYWJpbWV0aG9kKCkKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDEKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzMgLy8gMzIKICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuc3RhdGljX2FycmF5PGFyYzQudWludDgsIDMyPgogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMgogICAgZHVwCiAgICBsZW4KICAgIGludGNfMiAvLyA4CiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnVpbnQ2NAogICAgYnRvaQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE0NwogICAgLy8gY29uc3Qga2V5OiBCYWRnZUtleSA9IHsgaG9sZGVyLCBhc3NldCB9CiAgICBpdG9iCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNDgKICAgIC8vIGNvbnN0IGluZm8gPSB0aGlzLmJhZGdlKGtleSkKICAgIGNhbGxzdWIgYmFkZ2UKICAgIHN3YXAKICAgIGR1cAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE0OQogICAgLy8gbG9nZ2VkQXNzZXJ0KGluZm8uaXNzdWVyID09PSBUeG4uc2VuZGVyLCBlcnJOb3RJc3N1ZXIpCiAgICBleHRyYWN0IDAgMzIKICAgIGR1cAogICAgdHhuIFNlbmRlcgogICAgPT0KICAgIGJueiByZXZva2VfYWZ0ZXJfYXNzZXJ0QDMKICAgIGJ5dGVjIDQgLy8gIkVSUjplcnJCZ05pIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnTmkKCnJldm9rZV9hZnRlcl9hc3NlcnRAMzoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNTAKICAgIC8vIGxvZ2dlZEFzc2VydCgoaW5mby5mbGFncy5hc1VpbnQ2NCgpICYgQmFkZ2VQZXJtYW5lbnQpID09PSAwLCBlcnJQZXJtYW5lbnQpCiAgICBzd2FwCiAgICBwdXNoaW50IDQwCiAgICBnZXRieXRlCiAgICBpbnRjXzAgLy8gMQogICAgJgogICAgYnogcmV2b2tlX2FmdGVyX2Fzc2VydEA1CiAgICBieXRlYyA1IC8vICJFUlI6ZXJyQmdQbSIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ1BtCgpyZXZva2VfYWZ0ZXJfYXNzZXJ0QDU6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjE2CiAgICAvLyByZXR1cm4gR2xvYmFsLmN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MubWluQmFsYW5jZQogICAgZ2xvYmFsIEN1cnJlbnRBcHBsaWNhdGlvbkFkZHJlc3MKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0TWluQmFsYW5jZQogICAgYXNzZXJ0IC8vIGFjY291bnQgZnVuZGVkCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTk5LTIwNwogICAgLy8gaXR4bgogICAgLy8gICAuYXNzZXRUcmFuc2Zlcih7CiAgICAvLyAgICAgeGZlckFzc2V0OiBBc3NldChrZXkuYXNzZXQpLAogICAgLy8gICAgIGFzc2V0UmVjZWl2ZXI6IGluZm8uaXNzdWVyLAogICAgLy8gICAgIGFzc2V0QW1vdW50OiAxLAogICAgLy8gICAgIGFzc2V0Q2xvc2VUbzogaW5mby5pc3N1ZXIsCiAgICAvLyAgICAgZmVlOiAwLAogICAgLy8gICB9KQogICAgLy8gICAuc3VibWl0KCkKICAgIGl0eG5fYmVnaW4KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoyMDEKICAgIC8vIHhmZXJBc3NldDogQXNzZXQoa2V5LmFzc2V0KSwKICAgIGRpZyAyCiAgICBkdXAKICAgIGludGNfMyAvLyAzMgogICAgZXh0cmFjdF91aW50NjQKICAgIGR1cAogICAgY292ZXIgNQogICAgZGlnIDMKICAgIGR1cAogICAgaXR4bl9maWVsZCBBc3NldENsb3NlVG8KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoyMDMKICAgIC8vIGFzc2V0QW1vdW50OiAxLAogICAgaW50Y18wIC8vIDEKICAgIGl0eG5fZmllbGQgQXNzZXRBbW91bnQKICAgIGl0eG5fZmllbGQgQXNzZXRSZWNlaXZlcgogICAgaXR4bl9maWVsZCBYZmVyQXNzZXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxOTktMjA2CiAgICAvLyBpdHhuCiAgICAvLyAgIC5hc3NldFRyYW5zZmVyKHsKICAgIC8vICAgICB4ZmVyQXNzZXQ6IEFzc2V0KGtleS5hc3NldCksCiAgICAvLyAgICAgYXNzZXRSZWNlaXZlcjogaW5mby5pc3N1ZXIsCiAgICAvLyAgICAgYXNzZXRBbW91bnQ6IDEsCiAgICAvLyAgICAgYXNzZXRDbG9zZVRvOiBpbmZvLmlzc3VlciwKICAgIC8vICAgICBmZWU6IDAsCiAgICAvLyAgIH0pCiAgICBwdXNoaW50IDQKICAgIGl0eG5fZmllbGQgVHlwZUVudW0KICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoyMDUKICAgIC8vIGZlZTogMCwKICAgIGludGNfMSAvLyAwCiAgICBpdHhuX2ZpZWxkIEZlZQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE5OS0yMDcKICAgIC8vIGl0eG4KICAgIC8vICAgLmFzc2V0VHJhbnNmZXIoewogICAgLy8gICAgIHhmZXJBc3NldDogQXNzZXQoa2V5LmFzc2V0KSwKICAgIC8vICAgICBhc3NldFJlY2VpdmVyOiBpbmZvLmlzc3VlciwKICAgIC8vICAgICBhc3NldEFtb3VudDogMSwKICAgIC8vICAgICBhc3NldENsb3NlVG86IGluZm8uaXNzdWVyLAogICAgLy8gICAgIGZlZTogMCwKICAgIC8vICAgfSkKICAgIC8vICAgLnN1Ym1pdCgpCiAgICBpdHhuX3N1Ym1pdAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjc2CiAgICAvLyBiYWRnZXMgPSBCb3hNYXA8QmFkZ2VLZXksIEJhZGdlSW5mbz4oeyBrZXlQcmVmaXg6IEJhZGdlVmF1bHRCb3hQcmVmaXhCYWRnZXMgfSkKICAgIGJ5dGVjXzAgLy8gImIiCiAgICBzd2FwCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoyMDgKICAgIC8vIHRoaXMuYmFkZ2VzKGtleSkuZGVsZXRlKCkKICAgIGJveF9kZWwKICAgIHBvcAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjIxNgogICAgLy8gcmV0dXJuIEdsb2JhbC5jdXJyZW50QXBwbGljYXRpb25BZGRyZXNzLm1pbkJhbGFuY2UKICAgIGdsb2JhbCBDdXJyZW50QXBwbGljYXRpb25BZGRyZXNzCiAgICBhY2N0X3BhcmFtc19nZXQgQWNjdE1pbkJhbGFuY2UKICAgIGFzc2VydCAvLyBhY2NvdW50IGZ1bmRlZAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjIwOQogICAgLy8gY29uc3QgcmVmdW5kOiB1aW50NjQgPSBiZWZvcmUgLSB0aGlzLmFwcE1pbkJhbGFuY2UoKQogICAgLQogICAgZHVwCiAgICBjb3ZlciAzCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjI0CiAgICAvLyBpZiAoYW1vdW50ID09PSAwKSByZXR1cm4KICAgIGJ6IHJldm9rZV9hZnRlcl9pbmxpbmVkX3NtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo6QmFkZ2VWYXVsdC5yZWZ1bmRAMTEKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoyMjYKICAgIC8vIGNvbnN0IFtiYWxhbmNlXSA9IG9wLkFjY3RQYXJhbXMuYWNjdEJhbGFuY2UodG8pCiAgICBkdXAKICAgIGFjY3RfcGFyYW1zX2dldCBBY2N0QmFsYW5jZQogICAgcG9wCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjI3CiAgICAvLyBpZiAoYmFsYW5jZSA9PT0gMCAmJiBhbW91bnQgPCBHbG9iYWwubWluQmFsYW5jZSkgcmVjZWl2ZXIgPSBUeG4uc2VuZGVyCiAgICBieiByZXZva2VfYW5kX2NvbnRkQDgKICAgIGR1cAoKcmV2b2tlX2FmdGVyX2lmX2Vsc2VAMTA6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjI4CiAgICAvLyBpdHhuLnBheW1lbnQoeyByZWNlaXZlciwgYW1vdW50LCBmZWU6IDAgfSkuc3VibWl0KCkKICAgIGl0eG5fYmVnaW4KICAgIGRpZyAzCiAgICBpdHhuX2ZpZWxkIEFtb3VudAogICAgaXR4bl9maWVsZCBSZWNlaXZlcgogICAgaW50Y18wIC8vIDEKICAgIGl0eG5fZmllbGQgVHlwZUVudW0KICAgIGludGNfMSAvLyAwCiAgICBpdHhuX2ZpZWxkIEZlZQogICAgaXR4bl9zdWJtaXQKCnJldm9rZV9hZnRlcl9pbmxpbmVkX3NtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo6QmFkZ2VWYXVsdC5yZWZ1bmRAMTE6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjExCiAgICAvLyBlbWl0PEJhZGdlUmV2b2tlZD4oeyBhc3NldDoga2V5LmFzc2V0LCBob2xkZXI6IGtleS5ob2xkZXIsIGlzc3VlcjogaW5mby5pc3N1ZXIgfSkKICAgIHN3YXAKICAgIGV4dHJhY3QgMCAzMgogICAgdW5jb3ZlciAzCiAgICBpdG9iCiAgICBzd2FwCiAgICBjb25jYXQKICAgIHN3YXAKICAgIGNvbmNhdAogICAgcHVzaGJ5dGVzIDB4NDNlN2U1OTEgLy8gbWV0aG9kICJCYWRnZVJldm9rZWQodWludDY0LGFkZHJlc3MsYWRkcmVzcykiCiAgICBzd2FwCiAgICBjb25jYXQKICAgIGxvZwogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE0NQogICAgLy8gQGFiaW1ldGhvZCgpCiAgICBpdG9iCiAgICBieXRlY18xIC8vIDB4MTUxZjdjNzUKICAgIHN3YXAKICAgIGNvbmNhdAogICAgbG9nCiAgICBpbnRjXzAgLy8gMQogICAgcmV0dXJuCgpyZXZva2VfYW5kX2NvbnRkQDg6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjI3CiAgICAvLyBpZiAoYmFsYW5jZSA9PT0gMCAmJiBhbW91bnQgPCBHbG9iYWwubWluQmFsYW5jZSkgcmVjZWl2ZXIgPSBUeG4uc2VuZGVyCiAgICBkaWcgMgogICAgZ2xvYmFsIE1pbkJhbGFuY2UKICAgIDwKICAgIGJueiByZXZva2VfaWZfYm9keUA5CiAgICBkdXAKICAgIGIgcmV2b2tlX2FmdGVyX2lmX2Vsc2VAMTAKCnJldm9rZV9pZl9ib2R5QDk6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MjI3CiAgICAvLyBpZiAoYmFsYW5jZSA9PT0gMCAmJiBhbW91bnQgPCBHbG9iYWwubWluQmFsYW5jZSkgcmVjZWl2ZXIgPSBUeG4uc2VuZGVyCiAgICB0eG4gU2VuZGVyCiAgICBiIHJldm9rZV9hZnRlcl9pZl9lbHNlQDEwCgoKLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjpCYWRnZVZhdWx0Lm1ha2VQZXJtYW5lbnRbcm91dGluZ10oKSAtPiB2b2lkOgptYWtlUGVybWFuZW50OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE1NQogICAgLy8gQGFiaW1ldGhvZCgpCiAgICB0eG5hIEFwcGxpY2F0aW9uQXJncyAxCiAgICBkdXAKICAgIGxlbgogICAgaW50Y18zIC8vIDMyCiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnN0YXRpY19hcnJheTxhcmM0LnVpbnQ4LCAzMj4KICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDIKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzIgLy8gOAogICAgPT0KICAgIGFzc2VydCAvLyBpbnZhbGlkIG51bWJlciBvZiBieXRlcyBmb3IgYXJjNC51aW50NjQKICAgIGJ0b2kKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNTcKICAgIC8vIGNvbnN0IGtleTogQmFkZ2VLZXkgPSB7IGhvbGRlciwgYXNzZXQgfQogICAgaXRvYgogICAgY29uY2F0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTU4CiAgICAvLyBjb25zdCBpbmZvID0gdGhpcy5iYWRnZShrZXkpCiAgICBjYWxsc3ViIGJhZGdlCiAgICBzd2FwCiAgICBkdXAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNTkKICAgIC8vIGxvZ2dlZEFzc2VydChpbmZvLmlzc3VlciA9PT0gVHhuLnNlbmRlciwgZXJyTm90SXNzdWVyKQogICAgZXh0cmFjdCAwIDMyCiAgICB0eG4gU2VuZGVyCiAgICA9PQogICAgYm56IG1ha2VQZXJtYW5lbnRfYWZ0ZXJfYXNzZXJ0QDMKICAgIGJ5dGVjIDQgLy8gIkVSUjplcnJCZ05pIgogICAgbG9nCiAgICBlcnIgLy8gRVJSOmVyckJnTmkKCm1ha2VQZXJtYW5lbnRfYWZ0ZXJfYXNzZXJ0QDM6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTYwCiAgICAvLyBsb2dnZWRBc3NlcnQoKGluZm8uZmxhZ3MuYXNVaW50NjQoKSAmIEJhZGdlUGVybWFuZW50KSA9PT0gMCwgZXJyUGVybWFuZW50KQogICAgZHVwCiAgICBwdXNoaW50IDQwCiAgICBnZXRieXRlCiAgICBkdXAKICAgIGludGNfMCAvLyAxCiAgICAmCiAgICBieiBtYWtlUGVybWFuZW50X2FmdGVyX2Fzc2VydEA1CiAgICBieXRlYyA1IC8vICJFUlI6ZXJyQmdQbSIKICAgIGxvZwogICAgZXJyIC8vIEVSUjplcnJCZ1BtCgptYWtlUGVybWFuZW50X2FmdGVyX2Fzc2VydEA1OgogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE2MQogICAgLy8gdGhpcy5zZXRGbGFncyhrZXksIGluZm8sIGluZm8uZmxhZ3MuYXNVaW50NjQoKSB8IEJhZGdlUGVybWFuZW50KQogICAgaW50Y18wIC8vIDEKICAgIHwKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxOTEKICAgIC8vIHVwZGF0ZWQuZmxhZ3MgPSBuZXcgVWludDgoZmxhZ3MpCiAgICBpdG9iCiAgICBkdXAKICAgIGJpdGxlbgogICAgaW50Y18yIC8vIDgKICAgIDw9CiAgICBhc3NlcnQgLy8gb3ZlcmZsb3cKICAgIGV4dHJhY3QgNyAxCiAgICBzd2FwCiAgICBkaWcgMQogICAgcmVwbGFjZTIgNDAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo3NgogICAgLy8gYmFkZ2VzID0gQm94TWFwPEJhZGdlS2V5LCBCYWRnZUluZm8+KHsga2V5UHJlZml4OiBCYWRnZVZhdWx0Qm94UHJlZml4QmFkZ2VzIH0pCiAgICBieXRlY18wIC8vICJiIgogICAgdW5jb3ZlciAzCiAgICBkdXAKICAgIGNvdmVyIDMKICAgIGNvbmNhdAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE5MgogICAgLy8gdGhpcy5iYWRnZXMoa2V5KS52YWx1ZSA9IGNsb25lKHVwZGF0ZWQpCiAgICBzd2FwCiAgICBib3hfcHV0CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTkzCiAgICAvLyBlbWl0PEJhZGdlQ2hhbmdlZD4oeyBhc3NldDoga2V5LmFzc2V0LCBob2xkZXI6IGtleS5ob2xkZXIsIGZsYWdzOiBuZXcgVWludDgoZmxhZ3MpIH0pCiAgICBkdXAKICAgIGV4dHJhY3QgMzIgOAogICAgc3dhcAogICAgZXh0cmFjdCAwIDMyCiAgICBjb25jYXQKICAgIHN3YXAKICAgIGNvbmNhdAogICAgcHVzaGJ5dGVzIDB4OWM2MTU0YjAgLy8gbWV0aG9kICJCYWRnZUNoYW5nZWQodWludDY0LGFkZHJlc3MsdWludDgpIgogICAgc3dhcAogICAgY29uY2F0CiAgICBsb2cKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNTUKICAgIC8vIEBhYmltZXRob2QoKQogICAgaW50Y18wIC8vIDEKICAgIHJldHVybgoKCi8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo6QmFkZ2VWYXVsdC5ncmFudENvc3Rbcm91dGluZ10oKSAtPiB2b2lkOgpncmFudENvc3Q6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTY5CiAgICAvLyByZXR1cm4gQm94RmxhdE1iciArIEJveEJ5dGVNYnIgKiAoQmFkZ2VLZXlCeXRlcyArIEJhZGdlVmFsdWVCeXRlcykgKyBHbG9iYWwuYXNzZXRPcHRJbk1pbkJhbGFuY2UKICAgIHB1c2hpbnQgNDE3MDAKICAgIGdsb2JhbCBBc3NldE9wdEluTWluQmFsYW5jZQogICAgKwogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE2NwogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICBpdG9iCiAgICBieXRlY18xIC8vIDB4MTUxZjdjNzUKICAgIHN3YXAKICAgIGNvbmNhdAogICAgbG9nCiAgICBpbnRjXzAgLy8gMQogICAgcmV0dXJuCgoKLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjpCYWRnZVZhdWx0LmdldEJhZGdlW3JvdXRpbmddKCkgLT4gdm9pZDoKZ2V0QmFkZ2U6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTcyCiAgICAvLyBAYWJpbWV0aG9kKHsgcmVhZG9ubHk6IHRydWUgfSkKICAgIHR4bmEgQXBwbGljYXRpb25BcmdzIDEKICAgIGR1cAogICAgbGVuCiAgICBpbnRjXzMgLy8gMzIKICAgID09CiAgICBhc3NlcnQgLy8gaW52YWxpZCBudW1iZXIgb2YgYnl0ZXMgZm9yIGFyYzQuc3RhdGljX2FycmF5PGFyYzQudWludDgsIDMyPgogICAgdHhuYSBBcHBsaWNhdGlvbkFyZ3MgMgogICAgZHVwCiAgICBsZW4KICAgIGludGNfMiAvLyA4CiAgICA9PQogICAgYXNzZXJ0IC8vIGludmFsaWQgbnVtYmVyIG9mIGJ5dGVzIGZvciBhcmM0LnVpbnQ2NAogICAgYnRvaQogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE3NAogICAgLy8gY29uc3Qga2V5OiBCYWRnZUtleSA9IHsgaG9sZGVyLCBhc3NldCB9CiAgICBpdG9iCiAgICBjb25jYXQKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo3NgogICAgLy8gYmFkZ2VzID0gQm94TWFwPEJhZGdlS2V5LCBCYWRnZUluZm8+KHsga2V5UHJlZml4OiBCYWRnZVZhdWx0Qm94UHJlZml4QmFkZ2VzIH0pCiAgICBieXRlY18wIC8vICJiIgogICAgc3dhcAogICAgY29uY2F0CiAgICBkdXAKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNzUKICAgIC8vIGlmICghdGhpcy5iYWRnZXMoa2V5KS5leGlzdHMpIHsKICAgIGJveF9sZW4KICAgIGJ1cnkgMQogICAgYm56IGdldEJhZGdlX2FmdGVyX2lmX2Vsc2VAMwogICAgcG9wCiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTc2CiAgICAvLyByZXR1cm4geyBleGlzdHM6IGZhbHNlLCBpc3N1ZXI6IEdsb2JhbC56ZXJvQWRkcmVzcywgY2xhc3NJZDogMCwgZmxhZ3M6IG5ldyBVaW50OCgwKSwgcm91bmQ6IDAsIHRpbWVzdGFtcDogMCB9CiAgICBwdXNoYnl0ZXMgYmFzZTMyKEFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQSkKCmdldEJhZGdlX2FmdGVyX2lubGluZWRfc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjpCYWRnZVZhdWx0LmdldEJhZGdlQDQ6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTcyCiAgICAvLyBAYWJpbWV0aG9kKHsgcmVhZG9ubHk6IHRydWUgfSkKICAgIGJ5dGVjXzEgLy8gMHgxNTFmN2M3NQogICAgc3dhcAogICAgY29uY2F0CiAgICBsb2cKICAgIGludGNfMCAvLyAxCiAgICByZXR1cm4KCmdldEJhZGdlX2FmdGVyX2lmX2Vsc2VAMzoKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNzgKICAgIC8vIGNvbnN0IGluZm8gPSBjbG9uZSh0aGlzLmJhZGdlcyhrZXkpLnZhbHVlKQogICAgYm94X2dldAogICAgYXNzZXJ0IC8vIEJveCBtdXN0IGhhdmUgdmFsdWUKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxNzkKICAgIC8vIHJldHVybiB7IGV4aXN0czogdHJ1ZSwgaXNzdWVyOiBpbmZvLmlzc3VlciwgY2xhc3NJZDogaW5mby5jbGFzc0lkLCBmbGFnczogaW5mby5mbGFncywgcm91bmQ6IGluZm8ucm91bmQsIHRpbWVzdGFtcDogaW5mby50aW1lc3RhbXAgfQogICAgZHVwCiAgICBleHRyYWN0IDAgMzIKICAgIGRpZyAxCiAgICBleHRyYWN0IDMyIDgKICAgIGRpZyAyCiAgICBleHRyYWN0IDQwIDEKICAgIGRpZyAzCiAgICBleHRyYWN0IDQxIDgKICAgIHVuY292ZXIgNAogICAgZXh0cmFjdCA0OSA4CiAgICBwdXNoYnl0ZXMgMHg4MAogICAgdW5jb3ZlciA1CiAgICBjb25jYXQKICAgIHVuY292ZXIgNAogICAgY29uY2F0CiAgICB1bmNvdmVyIDMKICAgIGNvbmNhdAogICAgdW5jb3ZlciAyCiAgICBjb25jYXQKICAgIHN3YXAKICAgIGNvbmNhdAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE3MgogICAgLy8gQGFiaW1ldGhvZCh7IHJlYWRvbmx5OiB0cnVlIH0pCiAgICBiIGdldEJhZGdlX2FmdGVyX2lubGluZWRfc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjpCYWRnZVZhdWx0LmdldEJhZGdlQDQKCgovLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6OkJhZGdlVmF1bHQuYmFkZ2Uoa2V5OiBieXRlcykgLT4gYnl0ZXMsIGJ5dGVzOgpiYWRnZToKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czoxODQKICAgIC8vIHByaXZhdGUgYmFkZ2Uoa2V5OiBCYWRnZUtleSk6IEJhZGdlSW5mbyB7CiAgICBwcm90byAxIDIKICAgIC8vIHNtYXJ0X2NvbnRyYWN0cy9iYWRnZXMvdmF1bHQuYWxnby50czo3NgogICAgLy8gYmFkZ2VzID0gQm94TWFwPEJhZGdlS2V5LCBCYWRnZUluZm8+KHsga2V5UHJlZml4OiBCYWRnZVZhdWx0Qm94UHJlZml4QmFkZ2VzIH0pCiAgICBieXRlY18wIC8vICJiIgogICAgZnJhbWVfZGlnIC0xCiAgICBjb25jYXQKICAgIGR1cAogICAgLy8gc21hcnRfY29udHJhY3RzL2JhZGdlcy92YXVsdC5hbGdvLnRzOjE4NQogICAgLy8gbG9nZ2VkQXNzZXJ0KHRoaXMuYmFkZ2VzKGtleSkuZXhpc3RzLCBlcnJOb0JhZGdlKQogICAgYm94X2xlbgogICAgYnVyeSAxCiAgICBibnogYmFkZ2VfYWZ0ZXJfYXNzZXJ0QDIKICAgIHB1c2hieXRlcyAiRVJSOmVyckJnTmIiCiAgICBsb2cKICAgIGVyciAvLyBFUlI6ZXJyQmdOYgoKYmFkZ2VfYWZ0ZXJfYXNzZXJ0QDI6CiAgICAvLyBzbWFydF9jb250cmFjdHMvYmFkZ2VzL3ZhdWx0LmFsZ28udHM6MTg2CiAgICAvLyByZXR1cm4gY2xvbmUodGhpcy5iYWRnZXMoa2V5KS52YWx1ZSkKICAgIGJveF9nZXQKICAgIGFzc2VydCAvLyBCb3ggbXVzdCBoYXZlIHZhbHVlCiAgICBmcmFtZV9kaWcgLTEKICAgIHJldHN1Ygo=", "clear": "I3ByYWdtYSB2ZXJzaW9uIDEzCiNwcmFnbWEgdHlwZXRyYWNrIGZhbHNlCiNwcmFnbWEgYXV0b3NhbHQgZmFsc2UKCi8vIEBhbGdvcmFuZGZvdW5kYXRpb24vYWxnb3JhbmQtdHlwZXNjcmlwdC9iYXNlLWNvbnRyYWN0LmQudHM6OkJhc2VDb250cmFjdC5jbGVhclN0YXRlUHJvZ3JhbSgpIC0+IHVpbnQ2NDoKbWFpbjoKICAgIHB1c2hpbnQgMQogICAgcmV0dXJuCg==" }, "byteCode": { "approval": "DSAEAQAIICYGAWIEFR98dQhyZWdpc3RyeQtFUlI6ZXJyQmdOdAtFUlI6ZXJyQmdOaQtFUlI6ZXJyQmdQbTEZFEQxGEFWggUE8TIVFgQhvc6vBOqWOVQEg9xHOwSIS6YZNhoAjgUAHQHqAosC6wL5AIAEJA0vZzYaAI4BAAEANhoBSRUkEkQXKkxnIkOAAEkxFiIJSTgQIhJENhoBSRUkEkQXNhoCSU4CSRUlEkQ2GgNJFSQSRBdOAjYaBEkVIhJEI1NMMgMTQB6AC0VSUjplcnJCZ0JhsABLAXELRDEAEkHmBUsBcQBEIhJB0gVLAXEBREDCBUsBcQlEMgMSQawFSwFxCkQyAxJBlgUyCksCcABFAUCABSJAHoALRVJSOmVyckJnQnOwALExAEsCcQZESRUlEkQjKmVEshiABMvYixCyGkyyGrIagQayECOyAbO0PklXBABMVwAEKRJESRUiEkQjU0AegAtFUlI6ZXJyQmdOYbAAMgpzAUxOBUSxMgojshKyFEsBshGBBLIQI7IBszEWIghJRQgyBAxABiuwAEsGSTgQgQQSRDgRSwISQcICSwY4EiISQbACSwY4FDIKEkGcAksGOBUyAxJBiAIiQAYrsAAxAEwWSZMkDkRXBwFJTgUyBjIHTwUWSU4FTwRMUE8DUE8CFlBMFlBPAhZJTgJLBExQKExQTL8yCnMBRE8FCUUHSwQ4BzIKEkFkSwQ4CEsHEkFSIkAegAtFUlI6ZXJyQmdCcLAAMQBMTwNQTFBMUExQgAQmEzHETFCwIkMjQlEjQocCI0L/BDYaAUkVJRJENhoCSRUkEkQXFlCIjAZMSVcAIEkxABJACCcEsABMgShVIhpBCCcFsAAyCnMBRLFLAkklW0lOBUsDSbIVIrISshSyEYEEshAjsgGzKExQvEgyCnMBRAlJTgNBKklzAEhBVEmxSwOyCLIHIrIQI7IBs0xXACBPAxZMUExQgARD5+WRTFCwFilMULAiQ0sCMgEMQAZJQmExAEJpNhoBSRUlEkQ2GgJJFSQSRBcWUIjKA0xJVwAgMQASQAgnBLAASYEoVUkiGkEIJwWwACIZFkmTJA5EVwcBTEsBXCgoTwNJTgNQTL9JVyAITFcAIFBMUIAEnGFUsExQsCJDgeTFAjIQCBYpTFCwIkM2GgFJFSUSRDYaAkkVJBJEFxZQKExQSb1FAUCGAUiAOgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApTFCwIkO+RElXACBLAVcgCEsCVygBSwNXKQhPBFcxCIABgE8FUE8EUE8DUE8CUExQQmGKAQIoi/9QSb1FAUAegAtFUlI6ZXJyQmdOYrAAvkSL/4k=", "clear": "DYEBQw==" }, "events": [{ "name": "BadgeGranted", "args": [{ "type": "uint64", "name": "asset" }, { "type": "address", "name": "holder" }, { "type": "address", "name": "issuer" }, { "type": "uint64", "name": "classId" }, { "type": "uint8", "name": "flags" }] }, { "name": "BadgeRevoked", "args": [{ "type": "uint64", "name": "asset" }, { "type": "address", "name": "holder" }, { "type": "address", "name": "issuer" }] }, { "name": "BadgeChanged", "args": [{ "type": "uint64", "name": "asset" }, { "type": "address", "name": "holder" }, { "type": "uint8", "name": "flags" }] }], "templateVariables": {} };
var BadgeVaultParamsFactory = class _BadgeVaultParamsFactory {
  /**
   * Gets available create ABI call param factories
   */
  static get create() {
    return {
      _resolveByMethod(params) {
        switch (params.method) {
          case "create":
          case "create(uint64)void":
            return _BadgeVaultParamsFactory.create.create(params);
        }
        throw new Error(`Unknown ' + verb + ' method`);
      },
      /**
       * Constructs create ABI call params for the BadgeVault smart contract using the create(uint64)void ABI method
       *
       * @param params Parameters for the call
       * @returns An `AppClientMethodCallParams` object for the call
       */
      create(params) {
        return {
          ...params,
          method: "create(uint64)void",
          args: Array.isArray(params.args) ? params.args : [params.args.registry]
        };
      }
    };
  }
  /**
     * Constructs a no op call for the grant(pay,uint64,address,uint64,bool)void ABI method
     *
    * Put a badge the sender minted into this vault for `holder`. The vault opts in to `asset`; the
    transaction right after this call must send it the one unit. Takes a deposit of exactly
    `grantCost`.
  
    The asset must be the sender's own (the sender is its creator), a single unit with no decimals,
    and have no freeze or clawback address, so that once it is here only this vault can move it.
    Its metadata hash must be a design of the sender's that the DAO approved in the registry.
  
     *
     * @param params Parameters for the call
     * @returns An `AppClientMethodCallParams` object for the call
     */
  static grant(params) {
    return {
      ...params,
      method: "grant(pay,uint64,address,uint64,bool)void",
      args: Array.isArray(params.args) ? params.args : [params.args.payment, params.args.asset, params.args.holder, params.args.classId, params.args.permanent]
    };
  }
  /**
   * Constructs a no op call for the revoke(address,uint64)uint64 ABI method
   *
   * Revoke a revocable badge the sender issued: the NFT and the deposit go back to the sender.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static revoke(params) {
    return {
      ...params,
      method: "revoke(address,uint64)uint64",
      args: Array.isArray(params.args) ? params.args : [params.args.holder, params.args.asset]
    };
  }
  /**
   * Constructs a no op call for the makePermanent(address,uint64)void ABI method
   *
   * Turn a revocable badge the sender issued into a permanent one.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static makePermanent(params) {
    return {
      ...params,
      method: "makePermanent(address,uint64)void",
      args: Array.isArray(params.args) ? params.args : [params.args.holder, params.args.asset]
    };
  }
  /**
   * Constructs a no op call for the grantCost()uint64 ABI method
   *
   * The deposit `grant` takes: the badge box and the vault's opt-in to the asset.
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static grantCost(params) {
    return {
      ...params,
      method: "grantCost()uint64",
      args: Array.isArray(params.args) ? params.args : []
    };
  }
  /**
   * Constructs a no op call for the getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64) ABI method
   *
   * @param params Parameters for the call
   * @returns An `AppClientMethodCallParams` object for the call
   */
  static getBadge(params) {
    return {
      ...params,
      method: "getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64)",
      args: Array.isArray(params.args) ? params.args : [params.args.holder, params.args.asset]
    };
  }
};
var BadgeVaultFactory = (_class3 = class {
  /**
   * The underlying `AppFactory` for when you want to have more flexibility
   */
  
  /**
   * Creates a new instance of `BadgeVaultFactory`
   *
   * @param params The parameters to initialise the app factory with
   */
  constructor(params) {;_class3.prototype.__init8.call(this);_class3.prototype.__init9.call(this);_class3.prototype.__init10.call(this);
    this.appFactory = new (0, _appfactory.AppFactory)({
      ...params,
      appSpec: APP_SPEC2
    });
  }
  /** The name of the app (from the ARC-32 / ARC-56 app spec or override). */
  get appName() {
    return this.appFactory.appName;
  }
  /** The ARC-56 app spec being used */
  get appSpec() {
    return APP_SPEC2;
  }
  /** A reference to the underlying `AlgorandClient` this app factory is using. */
  get algorand() {
    return this.appFactory.algorand;
  }
  /**
   * Returns a new `AppClient` client for an app instance of the given ID.
   *
   * Automatically populates appName, defaultSender and source maps from the factory
   * if not specified in the params.
   * @param params The parameters to create the app client
   * @returns The `AppClient`
   */
  getAppClientById(params) {
    return new BadgeVaultClient(this.appFactory.getAppClientById(params));
  }
  /**
   * Returns a new `AppClient` client, resolving the app by creator address and name
   * using AlgoKit app deployment semantics (i.e. looking for the app creation transaction note).
   *
   * Automatically populates appName, defaultSender and source maps from the factory
   * if not specified in the params.
   * @param params The parameters to create the app client
   * @returns The `AppClient`
   */
  async getAppClientByCreatorAndName(params) {
    return new BadgeVaultClient(await this.appFactory.getAppClientByCreatorAndName(params));
  }
  /**
   * Idempotently deploys the BadgeVault smart contract.
   *
   * @param params The arguments for the contract calls and any additional parameters for the call
   * @returns The deployment result
   */
  async deploy(params = {}) {
    var _a;
    const result = await this.appFactory.deploy({
      ...params,
      createParams: ((_a = params.createParams) == null ? void 0 : _a.method) ? BadgeVaultParamsFactory.create._resolveByMethod(params.createParams) : params.createParams ? params.createParams : void 0
    });
    return { result: result.result, appClient: new BadgeVaultClient(result.appClient) };
  }
  /**
   * Get parameters to create transactions (create and deploy related calls) for the current app. A good mental model for this is that these parameters represent a deferred transaction creation.
   */
  __init8() {this.params = {
    /**
     * Gets available create methods
     */
    create: {
      /**
       * Creates a new instance of the BadgeVault smart contract using the create(uint64)void ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The create params
       */
      create: (params) => {
        return this.appFactory.params.create(BadgeVaultParamsFactory.create.create(params));
      }
    }
  }}
  /**
   * Create transactions for the current app
   */
  __init9() {this.createTransaction = {
    /**
     * Gets available create methods
     */
    create: {
      /**
       * Creates a new instance of the BadgeVault smart contract using the create(uint64)void ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The create transaction
       */
      create: (params) => {
        return this.appFactory.createTransaction.create(BadgeVaultParamsFactory.create.create(params));
      }
    }
  }}
  /**
   * Send calls to the current app
   */
  __init10() {this.send = {
    /**
     * Gets available create methods
     */
    create: {
      /**
       * Creates a new instance of the BadgeVault smart contract using an ABI method call using the create(uint64)void ABI method.
       *
       * @param params The params for the smart contract call
       * @returns The create result
       */
      create: async (params) => {
        const result = await this.appFactory.send.create(BadgeVaultParamsFactory.create.create(params));
        return { result: { ...result.result, return: result.result.return }, appClient: new BadgeVaultClient(result.appClient) };
      }
    }
  }}
}, _class3);
var BadgeVaultClient = (_class4 = class _BadgeVaultClient {
  /**
   * The underlying `AppClient` for when you want to have more flexibility
   */
  
  constructor(appClientOrParams) {;_class4.prototype.__init11.call(this);_class4.prototype.__init12.call(this);_class4.prototype.__init13.call(this);_class4.prototype.__init14.call(this);
    this.appClient = appClientOrParams instanceof _appclient.AppClient ? appClientOrParams : new (0, _appclient.AppClient)({
      ...appClientOrParams,
      appSpec: APP_SPEC2
    });
  }
  /**
   * Checks for decode errors on the given return value and maps the return value to the return type for the given method
   * @returns The typed return value or undefined if there was no value
   */
  decodeReturnValue(method, returnValue) {
    return returnValue !== void 0 ? _apparc56.getArc56ReturnValue.call(void 0, returnValue, this.appClient.getABIMethod(method), APP_SPEC2.structs) : void 0;
  }
  /**
   * Returns a new `BadgeVaultClient` client, resolving the app by creator address and name
   * using AlgoKit app deployment semantics (i.e. looking for the app creation transaction note).
   * @param params The parameters to create the app client
   */
  static async fromCreatorAndName(params) {
    return new _BadgeVaultClient(await _appclient.AppClient.fromCreatorAndName({ ...params, appSpec: APP_SPEC2 }));
  }
  /**
   * Returns an `BadgeVaultClient` instance for the current network based on
   * pre-determined network-specific app IDs specified in the ARC-56 app spec.
   *
   * If no IDs are in the app spec or the network isn't recognised, an error is thrown.
   * @param params The parameters to create the app client
   */
  static async fromNetwork(params) {
    return new _BadgeVaultClient(await _appclient.AppClient.fromNetwork({ ...params, appSpec: APP_SPEC2 }));
  }
  /** The ID of the app instance this client is linked to. */
  get appId() {
    return this.appClient.appId;
  }
  /** The app address of the app instance this client is linked to. */
  get appAddress() {
    return this.appClient.appAddress;
  }
  /** The name of the app. */
  get appName() {
    return this.appClient.appName;
  }
  /** The ARC-56 app spec being used */
  get appSpec() {
    return this.appClient.appSpec;
  }
  /** A reference to the underlying `AlgorandClient` this app client is using. */
  get algorand() {
    return this.appClient.algorand;
  }
  /**
   * Get parameters to create transactions for the current app. A good mental model for this is that these parameters represent a deferred transaction creation.
   */
  __init11() {this.params = {
    /**
     * Makes a clear_state call to an existing instance of the BadgeVault smart contract.
     *
     * @param params The params for the bare (raw) call
     * @returns The clearState result
     */
    clearState: (params) => {
      return this.appClient.params.bare.clearState(params);
    },
    /**
         * Makes a call to the BadgeVault smart contract using the `grant(pay,uint64,address,uint64,bool)void` ABI method.
         *
        * Put a badge the sender minted into this vault for `holder`. The vault opts in to `asset`; the
        transaction right after this call must send it the one unit. Takes a deposit of exactly
        `grantCost`.
    
        The asset must be the sender's own (the sender is its creator), a single unit with no decimals,
        and have no freeze or clawback address, so that once it is here only this vault can move it.
        Its metadata hash must be a design of the sender's that the DAO approved in the registry.
    
         *
         * @param params The params for the smart contract call
         * @returns The call params
         */
    grant: (params) => {
      return this.appClient.params.call(BadgeVaultParamsFactory.grant(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `revoke(address,uint64)uint64` ABI method.
     *
     * Revoke a revocable badge the sender issued: the NFT and the deposit go back to the sender.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    revoke: (params) => {
      return this.appClient.params.call(BadgeVaultParamsFactory.revoke(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `makePermanent(address,uint64)void` ABI method.
     *
     * Turn a revocable badge the sender issued into a permanent one.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    makePermanent: (params) => {
      return this.appClient.params.call(BadgeVaultParamsFactory.makePermanent(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `grantCost()uint64` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * The deposit `grant` takes: the badge box and the vault's opt-in to the asset.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    grantCost: (params = { args: [] }) => {
      return this.appClient.params.call(BadgeVaultParamsFactory.grantCost(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call params
     */
    getBadge: (params) => {
      return this.appClient.params.call(BadgeVaultParamsFactory.getBadge(params));
    }
  }}
  /**
   * Create transactions for the current app
   */
  __init12() {this.createTransaction = {
    /**
     * Makes a clear_state call to an existing instance of the BadgeVault smart contract.
     *
     * @param params The params for the bare (raw) call
     * @returns The clearState result
     */
    clearState: (params) => {
      return this.appClient.createTransaction.bare.clearState(params);
    },
    /**
         * Makes a call to the BadgeVault smart contract using the `grant(pay,uint64,address,uint64,bool)void` ABI method.
         *
        * Put a badge the sender minted into this vault for `holder`. The vault opts in to `asset`; the
        transaction right after this call must send it the one unit. Takes a deposit of exactly
        `grantCost`.
    
        The asset must be the sender's own (the sender is its creator), a single unit with no decimals,
        and have no freeze or clawback address, so that once it is here only this vault can move it.
        Its metadata hash must be a design of the sender's that the DAO approved in the registry.
    
         *
         * @param params The params for the smart contract call
         * @returns The call transaction
         */
    grant: (params) => {
      return this.appClient.createTransaction.call(BadgeVaultParamsFactory.grant(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `revoke(address,uint64)uint64` ABI method.
     *
     * Revoke a revocable badge the sender issued: the NFT and the deposit go back to the sender.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    revoke: (params) => {
      return this.appClient.createTransaction.call(BadgeVaultParamsFactory.revoke(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `makePermanent(address,uint64)void` ABI method.
     *
     * Turn a revocable badge the sender issued into a permanent one.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    makePermanent: (params) => {
      return this.appClient.createTransaction.call(BadgeVaultParamsFactory.makePermanent(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `grantCost()uint64` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * The deposit `grant` takes: the badge box and the vault's opt-in to the asset.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    grantCost: (params = { args: [] }) => {
      return this.appClient.createTransaction.call(BadgeVaultParamsFactory.grantCost(params));
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call transaction
     */
    getBadge: (params) => {
      return this.appClient.createTransaction.call(BadgeVaultParamsFactory.getBadge(params));
    }
  }}
  /**
   * Send calls to the current app
   */
  __init13() {this.send = {
    /**
     * Makes a clear_state call to an existing instance of the BadgeVault smart contract.
     *
     * @param params The params for the bare (raw) call
     * @returns The clearState result
     */
    clearState: (params) => {
      return this.appClient.send.bare.clearState(params);
    },
    /**
         * Makes a call to the BadgeVault smart contract using the `grant(pay,uint64,address,uint64,bool)void` ABI method.
         *
        * Put a badge the sender minted into this vault for `holder`. The vault opts in to `asset`; the
        transaction right after this call must send it the one unit. Takes a deposit of exactly
        `grantCost`.
    
        The asset must be the sender's own (the sender is its creator), a single unit with no decimals,
        and have no freeze or clawback address, so that once it is here only this vault can move it.
        Its metadata hash must be a design of the sender's that the DAO approved in the registry.
    
         *
         * @param params The params for the smart contract call
         * @returns The call result
         */
    grant: async (params) => {
      const result = await this.appClient.send.call(BadgeVaultParamsFactory.grant(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `revoke(address,uint64)uint64` ABI method.
     *
     * Revoke a revocable badge the sender issued: the NFT and the deposit go back to the sender.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    revoke: async (params) => {
      const result = await this.appClient.send.call(BadgeVaultParamsFactory.revoke(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `makePermanent(address,uint64)void` ABI method.
     *
     * Turn a revocable badge the sender issued into a permanent one.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    makePermanent: async (params) => {
      const result = await this.appClient.send.call(BadgeVaultParamsFactory.makePermanent(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `grantCost()uint64` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * The deposit `grant` takes: the badge box and the vault's opt-in to the asset.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    grantCost: async (params = { args: [] }) => {
      const result = await this.appClient.send.call(BadgeVaultParamsFactory.grantCost(params));
      return { ...result, return: result.return };
    },
    /**
     * Makes a call to the BadgeVault smart contract using the `getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64)` ABI method.
     *
     * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
     *
     * @param params The params for the smart contract call
     * @returns The call result
     */
    getBadge: async (params) => {
      const result = await this.appClient.send.call(BadgeVaultParamsFactory.getBadge(params));
      return { ...result, return: result.return };
    }
  }}
  /**
   * Clone this app client with different params
   *
   * @param params The params to use for the the cloned app client. Omit a param to keep the original value. Set a param to override the original value. Setting to undefined will clear the original value.
   * @returns A new app client with the altered params
   */
  clone(params) {
    return new _BadgeVaultClient(this.appClient.clone(params));
  }
  /**
   * Makes a readonly (simulated) call to the BadgeVault smart contract using the `grantCost()uint64` ABI method.
   *
   * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
   *
   * The deposit `grant` takes: the badge box and the vault's opt-in to the asset.
   *
   * @param params The params for the smart contract call
   * @returns The call result
   */
  async grantCost(params = { args: [] }) {
    const result = await this.appClient.send.call(BadgeVaultParamsFactory.grantCost(params));
    return result.return;
  }
  /**
   * Makes a readonly (simulated) call to the BadgeVault smart contract using the `getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64)` ABI method.
   *
   * This method is a readonly method; calling it with onComplete of NoOp will result in a simulated transaction rather than a real transaction.
   *
   * @param params The params for the smart contract call
   * @returns The call result
   */
  async getBadge(params) {
    const result = await this.appClient.send.call(BadgeVaultParamsFactory.getBadge(params));
    return result.return;
  }
  /**
   * Methods to access state for the current BadgeVault app
   */
  __init14() {this.state = {
    /**
     * Methods to access global state for the current BadgeVault app
     */
    global: {
      /**
       * Get all current keyed values from global state
       */
      getAll: async () => {
        const result = await this.appClient.state.global.getAll();
        return {
          registry: result.registry
        };
      },
      /**
       * Get the current value of the registry key in global state
       */
      registry: async () => {
        return await this.appClient.state.global.getValue("registry");
      }
    },
    /**
     * Methods to access box state for the current BadgeVault app
     */
    box: {
      /**
       * Get all current keyed values from box state
       */
      getAll: async () => {
        const result = await this.appClient.state.box.getAll();
        return {};
      },
      /**
       * Get values from the badges map in box state
       */
      badges: {
        /**
         * Get all current values of the badges map in box state
         */
        getMap: async () => {
          return await this.appClient.state.box.getMap("badges");
        },
        /**
         * Get a current value of the badges map by key from box state
         */
        value: async (key) => {
          return await this.appClient.state.box.getMapValue("badges", key);
        }
      }
    }
  }}
  newGroup() {
    const client = this;
    const composer = this.algorand.newGroup();
    let promiseChain = Promise.resolve();
    const resultMappers = [];
    return {
      /**
       * Add a grant(pay,uint64,address,uint64,bool)void method call against the BadgeVault contract
       */
      grant(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.grant(params)));
        resultMappers.push(void 0);
        return this;
      },
      /**
       * Add a revoke(address,uint64)uint64 method call against the BadgeVault contract
       */
      revoke(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.revoke(params)));
        resultMappers.push((v) => client.decodeReturnValue("revoke(address,uint64)uint64", v));
        return this;
      },
      /**
       * Add a makePermanent(address,uint64)void method call against the BadgeVault contract
       */
      makePermanent(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.makePermanent(params)));
        resultMappers.push(void 0);
        return this;
      },
      /**
       * Add a grantCost()uint64 method call against the BadgeVault contract
       */
      grantCost(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.grantCost(params)));
        resultMappers.push((v) => client.decodeReturnValue("grantCost()uint64", v));
        return this;
      },
      /**
       * Add a getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64) method call against the BadgeVault contract
       */
      getBadge(params) {
        promiseChain = promiseChain.then(async () => composer.addAppCallMethodCall(await client.params.getBadge(params)));
        resultMappers.push((v) => client.decodeReturnValue("getBadge(address,uint64)(bool,address,uint64,uint8,uint64,uint64)", v));
        return this;
      },
      /**
       * Add a clear state call to the BadgeVault contract
       */
      clearState(params) {
        promiseChain = promiseChain.then(() => composer.addAppCall(client.params.clearState(params)));
        return this;
      },
      addTransaction(txn, signer) {
        promiseChain = promiseChain.then(() => composer.addTransaction(txn, signer));
        return this;
      },
      async composer() {
        await promiseChain;
        return composer;
      },
      async simulate(options) {
        var _a;
        await promiseChain;
        const result = await (!options ? composer.simulate() : composer.simulate(options));
        return {
          ...result,
          returns: (_a = result.returns) == null ? void 0 : _a.map((val, i) => resultMappers[i] !== void 0 ? resultMappers[i](val) : val.returnValue)
        };
      },
      async send(params) {
        var _a;
        await promiseChain;
        const result = await composer.send(params);
        return {
          ...result,
          returns: (_a = result.returns) == null ? void 0 : _a.map((val, i) => resultMappers[i] !== void 0 ? resultMappers[i](val) : val.returnValue)
        };
      }
    };
  }
}, _class4);

// src/badges/layout.ts
var _sha2js = require('@noble/hashes/sha2.js');
var _algosdk = require('algosdk'); var _algosdk2 = _interopRequireDefault(_algosdk);
var BadgePermanent = 1;
var BADGE_VALUE_BYTES = 57;
var enc = (s) => new TextEncoder().encode(s);
var be64 = (n) => {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, n);
  return out;
};
var concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
var pk = (address) => _algosdk2.default.decodeAddress(address).publicKey;
var badgePrefix = (holder) => concat(enc("b"), pk(holder));
var badgeBoxName = (holder, asset) => concat(badgePrefix(holder), be64(asset));
var issuerBoxName = (issuer) => concat(enc("i"), pk(issuer));
var designBoxName = (hash) => concat(enc("d"), hash);
var designHash = (metadataJson) => _sha2js.sha256.call(void 0, typeof metadataJson === "string" ? enc(metadataJson) : metadataJson);
function decodeBadge(name, value) {
  if (name.length !== 41 || name[0] !== 98 || value.length !== BADGE_VALUE_BYTES) {
    throw new Error("Not a badge box");
  }
  const names = new DataView(name.buffer, name.byteOffset, name.byteLength);
  const values = new DataView(value.buffer, value.byteOffset, value.byteLength);
  const flags = value[40];
  return {
    asset: names.getBigUint64(33),
    holder: _algosdk2.default.encodeAddress(name.slice(1, 33)),
    issuer: _algosdk2.default.encodeAddress(value.slice(0, 32)),
    classId: values.getBigUint64(32),
    permanent: (flags & BadgePermanent) !== 0,
    round: values.getBigUint64(41),
    timestamp: values.getBigUint64(49)
  };
}

// src/badges/errors.ts
var BADGES_ERROR_MESSAGES = {
  errBgBa: "Invalid argument",
  errBgBp: "Deposit payment missing, wrong receiver or wrong amount",
  errBgNb: "No such badge for this holder",
  errBgNi: "Sender is not the issuer of this badge",
  errBgPm: "The badge is permanent and cannot be removed or changed this way",
  errBgNo: "No issuer profile for this account",
  errBgBs: "Badge NFT must be one unit with no decimals and no freeze or clawback, minted by the sender, and not already in the vault",
  errBgNt: "The next transaction in the group must send the badge NFT unit to the vault",
  errBgNd: "No such badge design",
  errBgDe: "A design with this metadata hash already exists",
  errBgNa: "The NFT's metadata hash is not an approved design of the sender",
  errBgTl: "Issuer profile field too long (name over 64 bytes or URI over 256 bytes)"
};
var translateBadgesError = _chunkZGCVKZRLjs.makeErrorTranslator.call(void 0, BADGES_ERROR_MESSAGES);

// src/badges/index.ts
var BadgeVaultSDK = class extends _chunkNIQFYFVJjs.BaseSDK {
  constructor(params) {
    super({ factory: BadgeVaultFactory, ...params });
  }
  async grantCost() {
    return await this.client.grantCost({ ...this.getReaderSendParams(), args: {} });
  }
  /** The badge, or undefined when `holder` has no badge `asset`. */
  async getBadge(holder, asset) {
    const view = await this.client.getBadge({ ...this.getReaderSendParams(), args: { holder, asset } });
    if (!view.exists) return void 0;
    return {
      asset,
      holder,
      issuer: view.issuer,
      classId: view.classId,
      permanent: (view.flags & BadgePermanent) !== 0,
      round: view.round,
      timestamp: view.timestamp
    };
  }
  /** Every badge `holder` has in the vault, read from its boxes. */
  async listBadges(holder) {
    const prefix = badgePrefix(holder);
    const names = await this.algorand.app.getBoxNames(this.appId);
    const mine = names.filter(
      ({ nameRaw }) => nameRaw.length === 41 && prefix.every((byte, i) => nameRaw[i] === byte)
    );
    const values = await this.algorand.app.getBoxValues(this.appId, mine.map(({ nameRaw }) => nameRaw));
    return mine.map(({ nameRaw }, i) => decodeBadge(nameRaw, values[i]));
  }
  /**
   * Put a badge NFT the sender minted into the vault for `holder`: the deposit, the grant call and
   * the transfer of the unit, in one group.
   */
  async grant(params) {
    const sendParams = this.getRequiredSendParams(params);
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: _algokitutils.microAlgo.call(void 0, await this.grantCost())
    });
    const transfer = await this.algorand.createTransaction.assetTransfer({
      ...sendParams,
      assetId: params.asset,
      receiver: this.client.appAddress,
      amount: 1n
    });
    await this.client.newGroup().grant({
      ...sendParams,
      args: {
        payment,
        asset: params.asset,
        holder: params.holder,
        classId: params.classId,
        permanent: _nullishCoalesce(params.permanent, () => ( false))
      }
    }).addTransaction(transfer, sendParams.signer).send({ populateAppCallResources: true, coverAppCallInnerTransactionFees: true });
  }
  /**
   * Mint a badge NFT from the sender (its manager, with no freeze or clawback), then grant it to
   * `holder`. Returns the asset ID.
   */
  async mintAndGrant(params) {
    const sendParams = this.getRequiredSendParams(params);
    const { assetId } = await this.algorand.send.assetCreate({
      sender: sendParams.sender,
      signer: sendParams.signer,
      total: 1n,
      decimals: 0,
      assetName: params.assetName,
      unitName: params.unitName,
      url: params.url,
      metadataHash: params.metadataHash,
      manager: sendParams.sender
    });
    await this.grant({ ...params, asset: assetId });
    return assetId;
  }
  async revoke({ sender, signer, holder, asset }) {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.revoke({
      ...sendParams,
      args: { holder, asset }
    });
    return _nullishCoalesce(refund, () => ( 0n));
  }
  async makePermanent({ sender, signer, holder, asset }) {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    await this.client.send.makePermanent({ ...sendParams, args: { holder, asset } });
  }
};
var BadgeRegistrySDK = class extends _chunkNIQFYFVJjs.BaseSDK {
  constructor(params) {
    super({ factory: BadgeRegistryFactory, ...params });
  }
  async getIssuer(issuer) {
    const exists = await this.client.isIssuer({ ...this.getReaderSendParams(), args: { issuer } });
    if (!exists) return void 0;
    return await this.client.getIssuer({ ...this.getReaderSendParams(), args: { issuer } });
  }
  /** Create or replace the sender's profile. Any change clears the DAO's listing. */
  async setIssuer({ sender, signer, name, image = "", criteria = "" }) {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const amount = await this.client.issuerCost({
      ...this.getReaderSendParams(),
      args: { issuer: sendParams.sender.toString(), name, image, criteria }
    });
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: _algokitutils.microAlgo.call(void 0, amount)
    });
    await this.client.send.setIssuer({
      ...sendParams,
      args: { payment, name, image, criteria }
    });
  }
  async removeIssuer({ sender, signer } = {}) {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.removeIssuer({
      ...sendParams,
      args: {}
    });
    return _nullishCoalesce(refund, () => ( 0n));
  }
  /** The design with this metadata hash, or undefined. */
  async getDesign(hash) {
    const box = await this.algorand.app.getBoxValue(this.appId, designBoxName(hash)).catch(() => void 0);
    if (box === void 0) return void 0;
    return await this.client.getDesign({ ...this.getReaderSendParams(), args: { hash } });
  }
  async isApprovedDesign(issuer, hash) {
    return await this.client.isApprovedDesign({ ...this.getReaderSendParams(), args: { issuer, hash } });
  }
  /** Propose a badge design for the DAO to approve. The vault only takes NFTs of approved designs. */
  async proposeDesign({ sender, signer, hash, uri }) {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const amount = await this.client.designCost({ ...this.getReaderSendParams(), args: { uri } });
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: _algokitutils.microAlgo.call(void 0, amount)
    });
    await this.client.send.proposeDesign({ ...sendParams, args: { payment, hash, uri } });
  }
  /** Remove a design the sender proposed. Badges already granted stay. Returns the refund. */
  async removeDesign({ sender, signer, hash }) {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.removeDesign({ ...sendParams, args: { hash } });
    return _nullishCoalesce(refund, () => ( 0n));
  }
};













exports.BADGES_ERROR_MESSAGES = BADGES_ERROR_MESSAGES; exports.BADGE_VALUE_BYTES = BADGE_VALUE_BYTES; exports.BadgePermanent = BadgePermanent; exports.BadgeRegistrySDK = BadgeRegistrySDK; exports.BadgeVaultSDK = BadgeVaultSDK; exports.badgeBoxName = badgeBoxName; exports.badgePrefix = badgePrefix; exports.decodeBadge = decodeBadge; exports.designBoxName = designBoxName; exports.designHash = designHash; exports.issuerBoxName = issuerBoxName; exports.translateBadgesError = translateBadgesError;
//# sourceMappingURL=index.js.map