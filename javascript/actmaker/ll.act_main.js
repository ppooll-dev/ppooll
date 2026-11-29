/*
    ll.act_main.js
        by klaus filip & joe steccato

    the main v8ui javascript for act responsibilities.

    TODO: improve function nomenclature:
        - "camelCase": called only with this JS
        - "snake_case": called from outer .maxpat via messages

    NOTE: the files "ll.act_title.js" and "ll.act_make.js" are folded into this file.
*/

autowatch = 1;
outlets = 1;

if (typeof ll === "undefined") {
    var ll = require("ll._utilities");
}

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

const args = jsarguments;

const act_args = {
    hash: args[1],
    name: args[2],
    color: args[3],
};
// post(JSON.stringify(act_args), "\n")

// dicts
const ll_presetsindict = new Dict("llpresetsindict");

// globals
var ll_global = new Global("ppooll");
var preferences = new Dict("ppooll-preferences");

// Mouse and Keyboard modifiers
var drag_gate = 1;
var mod = 0;

var xclick,
    yclick,
    xmove,
    ymove = 0;

let isHoveringLeft,
    isHoveringRight = false;

let showHoverIcons = true;

let is_llenviread = 0; // [r llenviread]

let prev_pres_menu = "(presets)";
let prev_tetris_menu = "(tetris)";

// preset TEXT
let TEXT_fontsize = 8;
let TEXT_dimensions = [0, 0];
let TEXT_size = 0; // num boxes
let TEXT_data = {};
let TEXT_updating = false;

let actname_receivers = [];

let is_menu_open = false;

// [v8] attributes
var isReady = 0;
declareattribute("isReady", {
    type: "long",
    embed: 1,
    default: 0,
    invisible: 1,
    setter: "set_isReady",
});

var act_name_index = "";
declareattribute("act_name_index", {
    type: "symbol",
    embed: 1,
    default: "",
});

var act_index = -1; // set dynamically, declared as attribute for persistence when saving this js
declareattribute("act_index", {
    type: "long",
    embed: 1,
    default: -1,
    invisible: 1,
});

// colors
var txt_color = [1, 1, 1, 1];
var bgcolor = [0, 0, 0, 1];

// patcher, box references
var act_patcher = this.patcher.parentpatcher; // top-level act patcher
var act_box = this.patcher.box; // act bpatcher box
var act_rect = [400, 400]; // act bpatcher rect in top-level act patcher

// act umenus
var title_menu,
    pres_menu,
    tetris_menu = null,
    obj_pat;

// title_menu options
let isMaster,
    isActiveStore = 0;

let titlebarShown,
    allTitlebarsShown,
    isgrow = false;

let title_menu_options = {};
let title_menu_options_list = [];

let ready_receivers = [];

// Acts can refresh stored values right before their state is dumped or
// stored (plugin@ copies the plugin's full state into [pattr plugin_state]).
// Opt-in: the act has an object named "prepare_dump" that accepts bang.
function prepareDump() {
    const prep = act_patcher.getnamed("prepare_dump");
    if (prep) prep.message("bang");
}

// ######################################################################## [ll.preset] grid
let in_sendto = 0; // > 0 while sendto() redirects pattrstorage replies

// message the act's [ll.preset] ("presets"), if it has one
function presetsUI(...msg) {
    const p = act_patcher.getnamed("presets");
    if (p && p.maxclass === "ll.preset") p.message(...msg);
}

// tell [ll.preset] the parameters, which are included (active), and active_store
function sendPresetsState() {
    const p = act_patcher.getnamed("presets");
    if (!p || p.maxclass !== "ll.preset") return;
    const pat = ll_global.pat && ll_global.pat[act_name_index];
    if (!pat) return;
    if (in_sendto) return; // pattrstorage replies are redirected (see sendto)

    const clients = [];
    pat.getclientlist().forEach((c) => {
        if (!isNeverRecalled(c)) clients.push(c, pat.getactive(c) ? 1 : 0);
    });
    p.message("clients", ...clients);
    p.message("activestore", isActiveStore ? 1 : 0);
}

// If a pattr value is a dictionary, return its contents as a plain object.
//   v8 getvalueof() of a pattr bound to vst~/amxd~ returns the parsed object;
//   other objects may return ["dictionary", <name>]
function dictValueContents(value) {
    if (value === null || value === undefined) return null;
    if (Array.isArray(value)) {
        if (value[0] === "dictionary" && typeof value[1] === "string") {
            try {
                return JSON.parse(new Dict(value[1]).stringify());
            } catch (e) {
                return null;
            }
        }
        return null;
    }
    if (value instanceof Dict) return JSON.parse(value.stringify());
    if (typeof value === "object") return value;
    return null;
}

// ######################################################################## general Handlers
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

function request_ready(r_address) {
    if (ready_receivers.indexOf(r_address) < 0) ready_receivers.push(r_address);
    if (isReady) messnamed(r_address, "act_ready");   // already ready: answer now
}

// ---- soft close ----
// fade this act's ll.blues out first, then dispose, so closing an act doesn't cut out audio
const CLOSE_FADE_MS = 25;              // ll.blues fades in 10 ms; a little margin
var closeTask = new Task(close_now, this);
var isClosing = false;

function close_soft(minDelay = 0) {
    if (isClosing) return;
    isClosing = true;
    ready_receivers.forEach((r) => messnamed(r, "act_closing"));
    const delay = Math.max(minDelay, ready_receivers.length ? CLOSE_FADE_MS : 0);
    closeTask.schedule(delay);
}

function close_now() {
    act_patcher.message("clean");
    act_patcher.message("dispose");
}

function set_isReady(v) {
    isReady = v;
    if (isReady) {
        post("already ready!", act_name_index, "\n");
        bang(true);
    }
}

// clean - before saving act.maxpat
function _clean() {
    title_menu.message("symbol", "");
    pres_menu.message("symbol", "(presets)");
    tetris_menu.message("symbol", "(tetris)");
    isReady = 0;
}

// from [r llenviread] :  1 == reading environment
function set_llenviread(is_reading) {
    is_llenviread = is_reading;
}

function bang(alreadyRegistered = false) {
    isReady = 0;

    act_patcher = this.patcher.parentpatcher;
    act_patcher.message("window", "notitle");
    act_patcher.message("window", "flags", "nogrow");
    act_patcher.message("window", "exec");

    act_patcher.locked_bgcolor = ll.makeColor(act_args.color);

    act_box = this.patcher.box;
	// post(act_patcher, act_box,"\n");

    title_menu = this.patcher.getnamed("title_menu");
    pres_menu = this.patcher.getnamed("pres_menu");
    tetris_menu = this.patcher.getnamed("tetris_menu");

    [title_menu, pres_menu, tetris_menu].forEach((m) => {
        if (!m) return;
        m.ignoreclick = 1;
        m.hidden = 1;
        this.patcher.sendtoback(m);
    });
    
    // check if act .maxpat was loaded with 2nd argument for index (ie "lload sinus 3")
    const act_patch_args = act_patcher.getattr("arguments");
    if(act_patch_args && act_patch_args.length > 1 && act_patch_args[1] !== "#2" && act_patch_args[1] > 0){
        act_index = act_patch_args[1]
    }else{
        act_index = ll.getNextActIndex(act_args.name)
    }
    act_name_index = `${act_args.name}${act_index}`;

    delete_old();

    act_box.hidden = 1;
    act_box.varname = "act";
    createbasics();
    act_box.hidden = 0;

    create_rest();

    // givename
    act_patcher.getnamed("pattrmarker").message("name", act_name_index);
    act_patcher.getnamed("thispatcher").message("patcher", act_name_index);

    if (act_patcher.getnamed("presets"))
        act_patcher.getnamed("presets").message("actname", act_name_index);

    if (!ll_global.state) ll_global.state = {};
    // add actname to Global state
    const act_state = {
        class: act_args.name,
        index: act_index,
        hash: act_args.hash,
        "inputs~": {},
    };
    ll_global.state[act_name_index] = { ...act_state };

    // add act_patcher ref to Global ll_global patcher references
    if (!ll_global.patchers) {
        ll_global.patchers = {};
    }
    if (!ll_global.patchers[act_name_index])
        ll_global.patchers[act_name_index] = act_patcher;

    if (!ll_global.pat) {
        ll_global.pat = {};
    }
    if (!ll_global.pat[act_name_index]) {
        ll_global.pat[act_name_index] = {
            // state is set by from_pat()
            clientlist: [],
            slotlist: [],
            activelist: {}, // { paramName: isActive }
            priority: {}, // { paramName: priority }
            dump: {}, // { paramName: value }

            getclientlist() {
                act_patcher.getnamed("pat").message("getclientlist");
                return this.clientlist;
            },

            getslotlist() {
                act_patcher.getnamed("pat").message("getslotlist");
                return this.slotlist;
            },

            getactive(client) {
                act_patcher.getnamed("pat").message("getactive", client);
                return this.activelist[client];
            },

            getactivelist() {
                return this.getclientlist()
                    .map((c) => ({ name: c, active: this.getactive(c) }))
                    .filter((c) => c.active)
                    .map((c) => c.name);
            },

            getpriority(client) {
                act_patcher.getnamed("pat").message("getpriority", client);
                return this.priority[client];
            },

            getprioritylist() {
                return this.getclientlist()
                    .map((c) => ({ name: c, priority: this.getpriority(c) }))
                    .sort((a, b) => a.priority - b.priority);
            },

            getdump() {
                prepareDump();
                const dict_dump = new Dict();
                const pat = act_patcher.getnamed("pat");
                this.getprioritylist().forEach(({ name: full_name }) => {
                    const param_path = full_name.split("::"); // ie. [vol] or [act, title_menu]
                    const param_name = param_path.pop(); // last item is the param varname

                    let patcher = act_patcher;

                    // walk subpatchers
                    param_path.forEach((seg) => {
                        const obj = patcher.getnamed(seg);
                        if (!obj || !obj.subpatcher) {
                            post(
                                "missing sub:",
                                seg,
                                act_name,
                                full_name,
                                "\n"
                            );
                            return;
                        }
                        patcher = obj.subpatcher();
                    });

                    // nested param object
                    const param_obj = patcher.getnamed(param_name);

                    if (!param_obj || !param_obj.getvalueof) {
                        post("missing param:", act_name_index, full_name, "\n");
                        return;
                    }

                    const value = param_obj.getvalueof();
                    const dictContents = dictValueContents(value);
                    if (dictContents) {
                        // dictionary-valued param (e.g. plugin@ plugin_state):
                        // store the contents, wrapped so ll.enviread treats it
                        // as one value instead of a subpatcher path
                        dict_dump.replace(full_name, 0); // create the key path
                        dict_dump.setparse(
                            full_name,
                            JSON.stringify({ _ll_dict: dictContents })
                        );
                    } else {
                        dict_dump.replace(full_name, value);
                    }
                });
                return dict_dump;
            },

            getdumpJSON() {
                return JSON.parse(this.getdump().stringify());
            },

            write_preset_path: write_preset_path,
        };
    }

    if (actname_receivers.length) {
        actname_receivers.forEach((r_address) => {
            messnamed(r_address, act_name_index);
        });
    }

    messnamed("actname", act_name_index);
    messnamed(act_args.hash + "actname", act_name_index);
    messnamed("::actname", "::" + act_name_index + "::");
    messnamed(act_args.hash + "::actname", "::" + act_name_index + "::");

    if (ll_global.live_ppooll_patcher) make_live();

    let is_host = act_args.name === "ho_st";
    // set title_menu options
    title_menu_options = is_host
        ? create_host_title_menu_options()
        : create_title_menu_options();

    title_menu_options_list = Object.keys(title_menu_options);

    const dict_title_menu = new Dict();
    dict_title_menu.set(
        "items",
        Object.keys(title_menu_options).map((o) =>
            o.startsWith("separator") ? "-" : o
        )
    );
    title_menu.message("dictionary", dict_title_menu.name);

    if (!alreadyRegistered) {
        // post("firstdump\n")
        first_dump();
    }

    //everything done !!!
    pres_refresh_menu();
    tetris_refresh_menu();

    title_menu.message("symbol", "");
    pres_menu.message("symbol", "(presets)");
    tetris_menu.message("symbol", "(tetris)");

    title_menu.message("clearchecks");
    pres_menu.message("clearchecks");
    tetris_menu.message("clearchecks");

    if (is_host) {
        // time, stopwatch menu
        handle_watch_selection("time");
    }

    change_TEXT("refresh");
    sendPresetsState();

    messnamed("acting", act_args.name, act_index, 1, act_args.hash);
    messnamed("act_ready", `${act_args.name}${act_index}`);
    messnamed(`${act_args.hash}instance`, act_index);

    // cascade appearance of act windows of the same type
    windpos((act_index - 1) * -16, (act_index - 1) * 16);

    isReady = 1;
    ready_receivers.forEach((r) => messnamed(r, "act_ready"));
    // post("ready\n");
    mgraphics.redraw();
}

function savebang() {
    // post("savebang\n")

    // save tetris "ƒ default" if act is in main ppooll package
    const isFactoryAct = ll_global.act_overview
        .filter(a => a.name === act_args.name)
        .some(a => a.parent === "ppooll");
    
    if(isFactoryAct)
        write_tetris("ƒ default");

    act_patcher.getnamed("thispatcher").message("patcher", act_name_index);
}

function notifydeleted() {
    // post("notifydeleted\n") // "freebang"

    // send msgs to remove from state
    if (ll_global.state[act_name_index]) delete ll_global.state[act_name_index];

    // remove from Global patcher references
    if (ll_global.patchers[act_name_index])
        delete ll_global.patchers[act_name_index];
    if (ll_global.pat[act_name_index]) delete ll_global.pat[act_name_index];

    if(act_args.name === "ho_st"){
        max.showmenubar();
    }

    messnamed("acting", act_args.name, act_index, -1);
    messnamed("ll_act_closed", act_name_index);
}

function request_actname(r_address) {
    // post("request actname", hash, "\n")
    if (isReady) {
        messnamed(r_address, act_name_index);
    } else {
        // post("not ready for actname", hash, "\n")
    }
    actname_receivers.push(r_address);
}

// ##########################################################################.  actui
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################
function onclick(x, y, but, cmd, shift, capslock, option, ctrl) {
    yclick = y;
    xclick = x;
    is_menu_open = false
    let uibr = this.box.rect;

    let drag_gate = x <= uibr[2] / 2;
    if(ll_global.nested_patcher)
        ll_global.live_ppooll_patcher.bringtofront(act_patcher.box)

    if (!drag_gate) {
        mod = shift | option | ctrl;
        is_menu_open = true;
        if (mod == 0) title_menu.message("show");
        else if (mod == 2) tetris_menu.message("show");
        else pres_menu.message("show");
    }
}

function ondrag(x, y, but, cmd, shift, capslock, option, ctrl) {
    if (drag_gate && !is_menu_open) {
        //post("drag");
        xmove = x - xclick;
        ymove = y - yclick;
        windpos(xmove, ymove);
    }
}

function onidle(x, y, but, cmd, shift, capslock, option, ctrl) {
    // post("onidle\n");
    // Only update if x is on the left half
    mod = shift | option | ctrl;

    if (x < this.box.rect[2] / 2) {
        isHoveringLeft = true;
        isHoveringRight = false;
    } else if (x >= this.box.rect[2] / 2 && x < this.box.rect[2]) {
        isHoveringLeft = false;
        isHoveringRight = true;
    }

    mgraphics.redraw(); // Trigger repaint
}

function onidleout() {
    isHoveringLeft = false;
    isHoveringRight = false;
    mod = 0;

    mgraphics.redraw();
}

function paint() {
    bgcolor = ll.makeColor(act_args.color);

    mgraphics.set_font_size(12);
    mgraphics.select_font_face((fontfamily = "Arial"), (weight = "bold"));
    let tw = mgraphics.text_measure(`${act_args.name}88`)[0] + 5;
    let brect = [0, 0, tw, 16];
    let mrect = [0, -7, tw, 16];

    const uib = this.box;
    uib.rect = brect;
    act_box = this.patcher.box;
    title_menu = this.patcher.getnamed("title_menu");
    pres_menu = this.patcher.getnamed("pres_menu");
    tetris_menu = this.patcher.getnamed("tetris_menu");

    act_box.rect = brect;
    title_menu.rect = mrect;
    pres_menu.rect = mrect;
    tetris_menu.rect = mrect;
    mgraphics.set_source_rgba(bgcolor);
    mgraphics.rectangle(brect);
    mgraphics.fill();
    txt_color = ll.getBrightness(bgcolor);
    mgraphics.set_source_rgba(txt_color);
    mgraphics.move_to(4, 12);

    let title_txt = !isReady ? "loading..." : act_name_index;

    // rename in act-title ?
    // ["ho_st", "buffer_host"].forEach(n => {
    //     if(title_txt.startsWith(n))
    //         title_txt = n;
    // })

    // show different text depending on key mods
    if (isHoveringRight && mod != 0) {
        title_txt = mod == 2 ? "tetris" : "presets";
    }

    mgraphics.text_path(title_txt);
    mgraphics.fill();

    if (!showHoverIcons) return;

    mgraphics.set_source_rgba(txt_color[0], txt_color[1], txt_color[2], 0.7); // triangle color
    if (isHoveringLeft) {
        mgraphics.move_to(2, 2); // top-left
        mgraphics.line_to(uib.rect[3] - 2, 2); // top-right of triangle
        mgraphics.line_to(2, uib.rect[3] - 2); // bottom-left of triangle
        mgraphics.close_path();
        mgraphics.fill();
    } else if (isHoveringRight) {
        const boxHeight = uib.rect[3]; // y2 of the rect (height)
        const triangleHeight = 4;
        const triangleWidth = 6;
        const padding = 3;

        const cx = uib.rect[2] - padding - triangleWidth / 2; // x center near right edge
        const cy = boxHeight / 2; // vertical center

        mgraphics.move_to(cx - triangleWidth / 2, cy - triangleHeight / 2); // top-left
        mgraphics.line_to(cx + triangleWidth / 2, cy - triangleHeight / 2); // top-right
        mgraphics.line_to(cx, cy + triangleHeight / 2); // bottom-center
        mgraphics.close_path();
        mgraphics.fill();
    }
}

// ##########################################################################.  title_menu
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

function handleTitleBar() {
    titlebarShown = !titlebarShown;
    act_patcher.message("window", titlebarShown ? "title" : "notitle");

    isgrow = titlebarShown;
    act_patcher.message("window", "flags", isgrow ? "grow" : "nogrow");

    act_patcher.message("window", "exec");
    if (title_menu)
        title_menu.message(
            "checkitem",
            title_menu_options_list.indexOf("titlebar"),
            titlebarShown
        );
}

// when a "master" is selected, this is called via [r ll_master_selected]
//  this is only responsible for turning off "master" for acts of the same class
//  ie sinus1 is currently master, sinus2 is selected as a new master
//      this method will uncheck and disable master in sinus1 (the old master)
function masterSelected(master_act_name, master_act_index) {
    if (master_act_name === act_args.name && master_act_index !== act_index) {
        // post("master", master_act_name, master_act_index)
        isMaster = 0;
        act_patcher.getnamed("pat").message("act::master", isMaster);
        title_menu.message("checksymbol", "master", isMaster);
    }
}

function create_title_menu_options() {
    const opts = {
        info: () => {
			messnamed("max","openfile", `${Math.random()}_x`, 
				`${act_args.name}.maxhelp`)
			// method without pcontrol..
			
           // this.patcher
             //   .getnamed("pcontrol")
               // .message("load", `${act_args.name}.maxhelp`);
        },
        clientwindow: () => {
            act_patcher.getnamed("pat").message("clientwindow");
        },
        storagewindow: () => {
            act_patcher.getnamed("pat").message("storagewindow");
        },
        separator1: null,

        titlebar: () => handleTitleBar(),
        close: () => {
            if (act_args.name === "ho_st") {
                // if ho_st1 'close', close all other acts first (each fades out)
                ll.allActNames()
                    .filter((act) => act !== "ho_st1")
                    .forEach((act) => {
                        messnamed(act, "v8", "close_soft");
                    });
                max.showmenubar();
                // close the host only after the acts have faded out
                close_soft(CLOSE_FADE_MS + 10);
                return;
            }
            close_soft();
        },
        back: () => {
            // in old act sub, we had this message going into ll.wsendback
            //  back;
            //  ho_st_screen back, front, back
            act_patcher.wind.sendtoback();
        },
        grow: () => {
            isgrow = !isgrow;
            act_patcher.message("window", "flags", isgrow ? "grow" : "nogrow");
            act_patcher.message("window", "exec");
        },
        master: () => {
            isMaster = !this.patcher.getnamed("master").getvalueof();
            this.patcher.getnamed("master").setvalueof(isMaster);
            title_menu.message(
                "checksymbol",
                "master",
                isMaster
            )
            messnamed("ll_master_selected", act_args.name, act_index);
        },
        active_store: () => {
            isActiveStore = isActiveStore ? 0 : 1;
            act_patcher
                .getnamed("pat")
                .message("act::active_store", isActiveStore);
            title_menu.message(
                "checkitem",
                Object.keys(title_menu_options).indexOf("active_store"),
                isActiveStore
            );
            sendPresetsState();
        },
        separator2: null,

        subpatch: () => {
            act_patcher.getnamed("sub").message("front");
        },
        actmaker: () => {
            act_patcher.getnamed("act").message("front");
        },
    };

    const filteredOpts = {};
    for (const [key, value] of Object.entries(opts)) {
        if (key === "info" && !ll.fileExists(`${act_args.name}.maxhelp`)) {
            filteredOpts["(info)"] = value; // if no .maxhelp, disable info
        } else {
            filteredOpts[key] = value;
        }
    }
    return filteredOpts;
}

function handle_watch_selection(selection) {
    // selection either time or stopwatch
    const watch_menu = act_patcher.getnamed("watch_menu");

    watch_menu.message("clear");
    watch_menu.message("append", "time");
    watch_menu.message("append", "stopwatch");
    watch_menu.message("append", "-");

    let stopwatch_items = ["start", "stop", "resume"];
    if (selection.includes('time'))
        stopwatch_items = stopwatch_items.map((item) => `(${item})`);

    stopwatch_items.forEach((item) => watch_menu.message("append", item));
	
    watch_menu.message("symbol", selection);
    watch_menu.message("clearchecks");
    watch_menu.message("checksymbol", selection, 1);

    ["stopwatch", "time"].forEach((mode) =>
        title_menu.message("checksymbol", mode, selection === mode)
    );
}

function create_host_title_menu_options() {
    const opts = { ...create_title_menu_options() };
    const ho_st_opts = {
        info: opts.info,
        clientwindow: opts.clientwindow,
        separator1: null,

        max_console: () => messnamed("max", "maxwindow"),
        clear_console: () => messnamed("max", "clearmaxwindow"),
        titlebar: opts.titlebar,
        all_titlebars: () => {
            // iterate over acts and show/hide titlebar
            allTitlebarsShown = !allTitlebarsShown;

            ll.allActNames().forEach((act) => {
                messnamed(
                    act,
                    "TP",
                    "window",
                    allTitlebarsShown ? "title" : "notitle"
                );

                isgrow = allTitlebarsShown;
                messnamed(
                    act,
                    "TP",
                    "window",
                    "flags",
                    isgrow ? "grow" : "nogrow"
                );

                messnamed(act, "TP", "window", "exec");
            });
        },
        "dsp(audio_settings)": () => messnamed("dsp", "status"),
        tetris: () => messnamed("lload", "tetris@"),
        refresh: () => () => messnamed("max", "refresh"),
        separator2: null,

        time: () => {
            handle_watch_selection("time");
        },
        stopwatch: () => {
            handle_watch_selection("stopwatch");
        },
        separator3: null,

        close: opts.close,
        closeall: () => {
            ll.allActNames().forEach((act) => {
                if (act === "ho_st1") messnamed(act, "TP", "clean");
                else messnamed(act, "v8", "close_soft");   // fade out, then dispose
            });
            if(ll_global.envi_name) {
                const envi_menu = ll_global.patchers["ho_st1"].getnamed("envi_menu");
                envi_menu.message("checksymbol", ll_global.envi_name, 0);
                envi_menu.message("setsymbol", "(environments)");
                ll_global.envi_name = 0;
            }
        },
        back: opts.back,
        grow: opts.grow,
        separator4: null,

        subpatch: opts.subpatch,
        actmaker: opts.actmaker,
        ppooll_state: () => {
            messnamed("ppooll_state", "bang");
        },
        clean: () => {
            ll.allActNames().forEach((act) => {
                messnamed(act, "TP", "clean");
            });
        },
        nan_clear: () => messnamed("ll_nan_clear", "clear"),
        separator5: null,
        report: () => messnamed("ll_report", "bang"),
    };

    if (ll_global.live_ppooll_patcher) {
        delete ho_st_opts.close;
        ho_st_opts.separator6 = null;
        ho_st_opts.hide = () => {
            messnamed("ll_live_show_hide", 0)
        };
    }

    return ho_st_opts;
}

function set_title_menu(selection) {
    // post("set_title_menu", selection, "\n");
    if (!isReady || selection === "" || selection === "_") return;

    const fn = title_menu_options[selection];
    if (!fn) {
        post("ll.act_title.js error", "no title_menu fn ", selection, "\n");
        return;
    }
    fn();
    title_menu.message("symbol", "");
}

// ##################################################################### tetris & pres_menu
// ##########################################################################################
function refresh_menu(
    name,
    fileTypes,
    folderTail,
    menuObj,
    addtItems = [],
    omitExt = false
) {
    const items = [`(${name})`, "-"];

    const userPath = `${ll_global.paths.user}/${act_args.name}${folderTail}`;
    const factoryPath = `${ll_global.paths.factory}/${act_args.name}${folderTail}`;

    const userFiles = ll
        .getFilesInFolder(userPath, fileTypes, omitExt)
        .filter((f) => f && f !== "")
        .filter(f => ll.getExtension(f)[1] 
            ? ['fxp', 'fxp'].indexOf(ll.getExtension(f)[1]) === -1 : // hack for files in vst@P
            true
        );
    const factoryFiles = ll
        .getFilesInFolder(factoryPath, fileTypes, omitExt)
        .filter((f) => f && f !== "")
        .map((file) => `ƒ ${file}`);

    items.push(...userFiles, "-", ...factoryFiles, "-", ...addtItems);
    const menuDict = new Dict();
    menuDict.set("items", items);
    menuObj.message("dictionary", menuDict.name);
}

// ##########################################################################.  Tetris
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

// write, clear!, TEXT are actions, not a state: the menus never keep them
// as their value (it would be saved in environments and presets).
const MENU_ACTIONS = ["write", "clear!", "TEXT"];
const isMenuAction = (s) => MENU_ACTIONS.indexOf(s) > -1;

// show the last loaded file (or the menu's title) again
function showMenuFile(menu, file, title) {
    const real = file && file !== "_" && file !== "-" && file !== title && !isMenuAction(file);
    menu.message("setsymbol", real ? file : title);
    menu.message("clearchecks");
    if (real) menu.message("checksymbol", file, 1);
}

function set_tetris_menu(selection) {
    //post("set_tetris_menu", act_name_index, ...args, "\n")
    if (selection === "_" || selection === "(tetris)" || selection === "")
        return;

    if (isMenuAction(selection)) {
        showMenuFile(tetris_menu, prev_tetris_menu, "(tetris)");
        if (selection !== "write" || is_llenviread) return;
    } else {
        tetris_menu.message("clearchecks");
        tetris_menu.message("checksymbol", selection, 1);
    }

    if (selection === "write") {
        // post(selection, prev_pres_menu, "\n");
        // show popup with last selected name
        // messnamed("ll_preset_menu", act_name_index, "write", prev_pres_menu);
        const dialog = this.patcher
            .getnamed("dialog")
            .subpatcher()
            .getnamed("route");
        dialog.message("return", "write_tetris");
        dialog.message("path", `${ll_global.paths.user}/${act_args.name}T`);
        let write_tetris_name = prev_tetris_menu;
        if (
            write_tetris_name === "_" ||
            write_tetris_name === "(tetris)" ||
            write_tetris_name === ""
        )
            write_tetris_name = "_";

        dialog.message("set", write_tetris_name);
        dialog.message("bang");
        return;
    }

    // load tetris layout
    prev_tetris_menu = selection;
    const isFactory = selection.startsWith("ƒ ");
    const basePath = ll_global.paths[isFactory ? "factory" : "user"];

    const tetrisName = selection.replace("ƒ ", "");
    const tetrisPath = `${basePath}/${act_args.name}T/${tetrisName}`;

    const tetrisDict = new Dict();
    tetrisDict.import_json(tetrisPath);
    const tetrisObj = JSON.parse(tetrisDict.stringify());

    const hiddenAttrs = {};
	
    Object.keys(tetrisObj)
        .filter((o) => o !== "window")
        .forEach((objName) => {
            const obj = act_patcher.getnamed(objName);
			//post("tetris",tetrisPath,objName,"\n");
            if (!obj) {
                post(
                    "ppooll tetris_read: ",
                    "no object",
                    act_name_index,
                    objName,
                    "\n"
                );
                return;
            }
            obj.hidden = 1;
            Object.keys(tetrisObj[objName])
                .filter((a) => {
                    if (a === "hidden") {
                        hiddenAttrs[objName] = tetrisObj[objName].hidden;
                        return false;
                    }
                    return true;
                })
                .forEach((attrName) => {
                    // old tetris files set the preset grid's size with jsarguments
                    if (objName === "presets" && obj.maxclass === "ll.preset" && attrName === "jsarguments") {
                        const attrs = presetsAttrsFromArgs(tetrisObj[objName][attrName]);
                        Object.keys(attrs).forEach((a) => obj.setattr(a, attrs[a]));
                        return;
                    }
                    if (!obj[attrName]) {
						return;
                        post(
                            "ppooll tetris: no object attr",
                            act_name_index,
                            objName,
                            attrName,
                            "\n"
                        );
                        
                    }
                    let attrValue = tetrisObj[objName][attrName];
                    //post("all_Attr",attrName," : ",attrValue,"\n");
                    // if value is object and has .color key, set here
                    if (
                        attrValue &&
                        typeof attrValue === "object" &&
                        !Array.isArray(attrValue)
                    ) {
						
                        //post("dictAttr",attrName," : ",Object.keys(attrValue),"\n");
                        if (!attrValue.color) {
                            return;
                        }
                        attrValue = attrValue.color;
                    }

                    obj[attrName] = attrValue;

                    if (objName === "presets" && obj.maxclass === "v8ui") {
                        obj.message("jsargumentsConvert", "bang");
                    }

                    // bang bpatchers
                    if (attrName === "patcher") {
                        messnamed(act_name_index, objName, "bang");
                    }
                });
            // bang bpatchers
            if (["ll.blues", "llblues", "llwf"].indexOf(objName) > -1) {
                messnamed(act_name_index, objName, "bang");
            }
        });

    // window size
    const w = tetrisObj.window;
    const size = [w[2] - w[0], w[3] - w[1]]; // [width, height]
    wsize(size[0], size[1]);

    // reset all hidden
    Object.keys(hiddenAttrs).forEach((objName) => {
        const obj = act_patcher.getnamed(objName);
        if (obj) obj.hidden = hiddenAttrs[objName];
    });
}

function getTetrisFromObject(obj) {
    const objTetris = {
        patching_rect: [
            obj.rect[0],
            obj.rect[1],
            obj.rect[2] - obj.rect[0],
            obj.rect[3] - obj.rect[1],
        ],
        hidden: obj.hidden,
    };

    const attributes = obj.getattrnames();
    if (!attributes) {
        post("ppooll write_tetris: no attributes for obj", obj.varname, "\n");
        return null;
    }
    //post("aaaaaaaa",obj.varname, obj.maxclass,"ttt",attributes, "\n");
    for (i = 0; i < attributes.length; i++) {
        if (attributes[i] === "fontsize") {
            //post("--------", obj.varname, obj.maxclass, attributes[i], obj.getattr(attributes[i]), "\n");
            if (obj.maxclass !== "patcher" && obj.maxclass !== "jpatcher")
                objTetris[attributes[i]] = obj.getattr(attributes[i]);
        }
        if (attributes[i] === "boxsize" && obj.varname === "presets") {
            //post("--------", obj.varname, obj.maxclass, attributes[i], obj.getattr(attributes[i]), "\n");
            objTetris[attributes[i]] = obj.getattr(attributes[i]);
        }
        if (attributes[i] === "jsarguments") {
            // post("tetris jsarguments", objTetris[attributes[i]], "\n");
            objTetris[attributes[i]] = obj[attributes[i]];
        }
        if (
            /color/.test(attributes[i]) &&
            obj.maxclass !== "patcher" &&
            obj.maxclass !== "jpatcher" &&
			attributes[i] !== "applycolors" &&
			attributes[i] !== "bubbleusescolors"	
        ) {
            let attrs = obj.getattr(attributes[i]);

            if (attrs && attrs.name) {
                const d = new Dict(attrs.name);

                attrs = JSON.parse(d.stringify());
                //post(attrs, "\n")
            }

            //post("--------", obj.varname, obj.maxclass, attributes[i], obj.getattr(attributes[i]), "\n");
            objTetris[attributes[i]] = attrs;
        }
    }
    return objTetris;
}

function get_tetris() {
    // used also by tetris@ to fill its local dict "tetris_work"
    //post("getT",act_patcher.name,"\n");
    const actTetris = { window: act_patcher.wind.location };

    act_patcher.apply((obj) => {
        if (
            !obj.varname ||
            ll.tetris.class_excludes.indexOf(obj.maxclass) > -1 ||
            ll.tetris.name_excludes.indexOf(obj.varname) > -1
        )
            return true; // skip

        const objTetris = getTetrisFromObject(obj);
        if (objTetris) actTetris[obj.varname] = { ...objTetris };
        return true;
    });
    //post("actT",Object.keys(actTetris),"\n");
    const tetrisDict = new Dict("tetris_work");
    tetrisDict.parse(JSON.stringify(actTetris));
    return tetrisDict;
}

function write_tetris(name) {
    const tetrisDict = get_tetris();
    const isFactory = name.startsWith("ƒ ");
    const tetrisName = name.replace("ƒ ", "");
    const basePath = ll_global.paths[isFactory ? "factory" : "user"];
    const actPath = `${basePath}/${act_args.name}T`;
    const fullPath = `${actPath}/${tetrisName}.json`;

    if (!ll.mkdir(actPath)) {
        post(
            "ppooll write_tetris error: folder could not be made:\n",
            actPath,
            "\n"
        );
        return;
    }

    tetrisDict.export_json(fullPath);
    tetris_refresh_menu()

    // check in tetris_menu
    prev_tetris_menu = name;
    showMenuFile(tetris_menu, name, "(tetris)");
}

function tetris_refresh_menu() {
    const additionalItems = ['-', 'write'];
    const current = tetris_menu.getvalueof();
    refresh_menu("tetris", [], "T", tetris_menu, additionalItems, false);
    tetris_menu.message("clearchecks");
    tetris_menu.message("checksymbol", current, 1);
}

// ########################################################################## presets
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

function write_preset(name) {
    const isFactory = name.startsWith("ƒ ");

    const tetrisName = name.replace("ƒ ", "");
    const basePath = ll_global.paths[isFactory ? "factory" : "user"];
    const actPath = `${basePath}/${act_args.name}P`;
    const fullPath = `${actPath}/${tetrisName}.json`;

    prepareDump();
    act_patcher.getnamed("pat").message("store", 1000);

    if (!ll.mkdir(actPath)) {
        post(
            "ppooll write_preset error: folder could not be made:\n",
            actPath,
            "\n"
        );
        return;
    }

    write_preset_path(fullPath);
    presetsUI("clean", "file");
    pres_refresh_menu();

    // check in pres_menu
    prev_pres_menu = name;
    showMenuFile(pres_menu, name, "(presets)");
}

function write_preset_path(fullPath) {
	if (preset2act) {
		messnamed(`::${act_name_index}::preset_write_path`, fullPath );
		return;
	}
    act_patcher.getnamed("pat").message("write", fullPath);

    const presetDict = new Dict();
    presetDict.import_json(fullPath);
    const presetJSON = JSON.parse(presetDict.stringify());

    if (presetJSON.pattrstorage) {
        presetJSON.pattrstorage.TEXT = {
            fontsize: TEXT_fontsize,
            ...TEXT_data,
        };
    }

    presetDict.parse(JSON.stringify(presetJSON));
    presetDict.export_json(fullPath);

    // post("ppooll write_preset: DONE", act_args.name, fullPath, "\n");
}

function anySlotHasActiveStore(pattrObj) {
    const slots = pattrObj?.pattrstorage?.slots;
    if (!slots) return false;

    for (const slotId in slots) {
        const data = slots[slotId]?.data;
        if (!data) continue;

        const v = data["act::active_store"];
        if (
            Array.isArray(v) &&
            v.some((item) => typeof item === "string" && item.trim().length > 0)
        ) {
            return true; // FOUND one
        }
    }
    return false; // none found
}
let preset2act = false;
function preset_to_act(p){
	preset2act = (p === 1) ? true : false;
	//post(act_name_index,preset2act);
}
// sent with pstoread "menu" (preset menu / json environment) or "environment"
// (folder environment, read by ll.enviread). snap@ only loads its acts for "menu".
let preset_read_source = "menu";

function read_preset_path(fullPath, presetName = 0) {
    if(!ll.fileExistsStrict(fullPath)){
        // post("old ppooll preset (not json)\n")
        return
    }
	if (preset2act) {
		messnamed(`::${act_name_index}::preset_read_path`, fullPath );
		return;
	}
	let pat = act_patcher.getnamed("pat");
    const presetDict = new Dict();
    presetDict.import_json(fullPath);

    const presetJson = JSON.parse(presetDict.stringify());

    // recall all parameter values from slot 1000 directly from JSON
    //      this includes parameters where active=0
	/*
    if(presetJson.pattrstorage.slots["1000"]) {
        const presetState = presetJson.pattrstorage.slots["1000"].data;
        ll_global.pat[act_name_index].getprioritylist().forEach(p => {
            if(["act::pres_menu", "act::title_menu"].indexOf(p.name) > -1) return;
            const paramObj = act_patcher.getnamed(p.name);
            const value = presetState[p.name];
            // dictionary values (e.g. plugin@ plugin_state) are recalled by
            // "pat 1000" below; setvalueof can't take them
            if (value && typeof value === "object" && !Array.isArray(value)) return;
            if (value === undefined) return;
            // setting a momentary button's value presses it
            if (isMomentary(paramObj)) return;
            if(paramObj)
                paramObj.setvalueof(value);
        })
    }
	*/

	// ####################################################################  active hack
    // set all active flags to 1
	ll_global.pat[act_name_index].getclientlist().forEach((client) => {
		pat.message("active", client, 1);
		let c_arr = client.split("::"); // parameter is in a subpatch
		if (c_arr.length > 1){
			pat.message("active", c_arr[0], 1);
			// ..even the active-flag for a subpatch set to 1 !!
		}
	});
	// ppooll pattrstorages are all in activewritemode 1,
	// which stores active-flags, but only if they are 0.
	// reading the preset-file will set active flags to 0 if so defined
	// ####################################################################  /active hack
    preset_read_source = presetName ? "menu" : "environment";
    pat.message("read", fullPath);	
    preset_read_source = "menu";
    deactivateMomentary(); // the active hack switched them on again
    pat.message(1000);
    deactivateNeverRecalled(); // after 1000, which restores their values

    if (anySlotHasActiveStore(presetJson)) {
        isActiveStore = 1;
        title_menu.message(
            "checkitem",
            Object.keys(title_menu_options).indexOf("active_store"),
            isActiveStore
        );
        pat.message("act::active_store", 1);
    }

    recall_TEXT_from_dict(act_args.name, presetName, fullPath);
    sendPresetsState();
    presetsUI("clean");
}

function set_preset_menu(args) {
    const d = new Dict();
    messnamed("ll_dict_pull_from_coll", "llpresetsincoll", d.name);

    const presets_in_coll = JSON.parse(d.stringify());
    if (Object.keys(presets_in_coll).includes(act_name_index)) {
        post("TODO: presets in coll!\n");

        // symbol => coll name ie "1447clocker"
        // matrix => jit.matrix?  can't find what uses this
        // special => send %s_%s, pattrforward

        return;
    }

    const msgs = Array.isArray(args) ? args : [args];
    const selection = msgs.shift();
    let preset_name = selection;

    pres_menu.message("clearchecks");

    if (
        preset_name === "_" ||
        preset_name === "(presets)" ||
        preset_name === ""
    )
        return;

    const pat = act_patcher.getnamed("pat");

    if (isMenuAction(selection)) {
        showMenuFile(pres_menu, prev_pres_menu, "(presets)");
        if (is_llenviread) return; // an old environment saved an action
    }

    if (selection === "write") {
        // post(selection, prev_pres_menu, "\n");
        // show popup with last selected name
        // messnamed("ll_preset_menu", act_name_index, "write", prev_pres_menu);
        const dialog = this.patcher
            .getnamed("dialog")
            .subpatcher()
            .getnamed("route");
        dialog.message("return", "write_preset");
        dialog.message("path", `${ll_global.paths.user}/${act_args.name}P`);
        let write_pres_name = prev_pres_menu;
        if (
            write_pres_name === "_" ||
            write_pres_name === "(presets)" ||
            write_pres_name === ""
        )
            write_pres_name = "_";

        dialog.message("set", write_pres_name);
        dialog.message("bang");
        return;
    }

    if (selection === "clear!") {
        // clear presets
        const presetsObj = act_patcher.getnamed("presets");
        if (presetsObj) presetsObj.message("clear");

        pat.message("clear");
        pat.message("getslotlist");
        pat.message("presets", 0);

        prev_pres_menu = "_";
        showMenuFile(pres_menu, prev_pres_menu, "(presets)");
        clearTEXT();
        update_TEXT();
        presetsUI("clean");

        return;
    }

    if (selection === "TEXT") {
        // show TEXT
        calc_TEXT_dimensions();
        const editPatcher = this.patcher.getnamed("edit_preset_TEXT");
        editPatcher.message("front");

        let l = editPatcher.subpatcher().wind.location;
        let width = Math.max(TEXT_dimensions[0] * 20 + 40, 280);
        let height = Math.max(TEXT_dimensions[1] * 20 + 90, 130);
        editPatcher.subpatcher().wind.location = [
            l[0],
            l[1],
            l[0] + width,
            l[1] + height,
        ];

        return;
    }

    // read
    prev_pres_menu = selection;
    pres_menu.message("clearchecks");
    pres_menu.message("checksymbol", selection, 1);

    // load preset json
    const isFactory = selection.startsWith("ƒ ");
    const basePath = ll_global.paths[isFactory ? "factory" : "user"];

    const presetName = selection.replace("ƒ ", "");
    const fullPath = `${basePath}/${act_args.name}P/${presetName}.json`;

    read_preset_path(fullPath, selection);

    pres_menu.message("setsymbol", prev_pres_menu);
}

function pres_refresh_menu() {
    const additionalItems = ["write", "clear!", "TEXT", "_"];
    const current = pres_menu.getvalueof();

    refresh_menu(
        "presets",
        [], // ["DATA", "JSON"],
        "P",
        pres_menu,
        additionalItems,
        true
    );
    pres_menu.message("clearchecks");
    pres_menu.message("checksymbol", current, 1);
}

// ####################################################################### ekmek actmake
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

function delete_old() {
    let did_delete = false;
    [
        "master",
        "title_LCD",
        "title_menu",
        "tetris_menu",
        "pres_menu",
        "loadmess",
    ].forEach((old_name) => {
        let o = act_patcher.getnamed(old_name);
        if (o) {
            did_delete = true;
            act_patcher.remove(o);
        }
    });

    // replace old js preset grids (jsui / v8ui) with [ll.preset]
    const presetsObj = act_patcher.getnamed("presets");
    if (presetsObj && (presetsObj.maxclass === "jsui" || presetsObj.maxclass === "v8ui")) {
        const attrs = getOldPresetsAttrs(presetsObj);
        const rect = presetsObj.rect;
        const hidden = presetsObj.hidden;

        act_patcher.remove(presetsObj);

        const presets_c = act_patcher.newdefault(rect[0], rect[1], "ll.preset");
        presets_c.varname = "presets";
        Object.keys(attrs).forEach((name) => presets_c.setattr(name, attrs[name]));
        presets_c.rect = rect;
        presets_c.hidden = hidden;
        did_delete = true;
    }

    if (did_delete && preferences.get("general::show_actupdate")) messnamed("ll_show_update_act", act_name_index);
}

// boxsize and colours of an old preset grid, as ll.preset attributes
// old preset-grid arguments [boxsize, "r g b" x4 (0-255)] → ll.preset attributes
function presetsAttrsFromArgs(args) {
    const attrs = {};
    args = (Array.isArray(args) ? args : [args]).filter((a) => a !== "" && a !== undefined && a !== null);
    if (typeof args[0] === "number") attrs.boxsize = args[0];
    ["vfrgb", "vbrgb", "vrgb2", "vrgb3"].forEach((name, i) => {
        const s = args[i + 1];
        if (typeof s === "string" && s.trim()) {
            const rgb = s.trim().split(/\s+/).map((v) => Number(v) / 255);
            attrs[name] = [rgb[0] || 0, rgb[1] || 0, rgb[2] || 0, 1];
        }
    });
    return attrs;
}

function getOldPresetsAttrs(obj) {
    const attrs = presetsAttrsFromArgs(obj.getattr("jsarguments"));

    if (obj.maxclass === "v8ui") {
        ["boxsize", "vbrgb", "vfrgb", "vrgb2", "vrgb3"].forEach((name) => {
            const v = obj.getattr(name);
            if (v !== null && v !== undefined) attrs[name] = v;
        });
    }
    return attrs;
}

function createbasics() {
    let obj = null;
    const tpp = act_patcher;
    const ar = act_rect;
    if (!tpp.getnamed("pattrmarker")) {
        if (!tpp.getnamed("pat")) {
            obj = tpp.newdefault(ar[0], ar[1] - 21, "pattrstorage", "pat");
            obj.varname = "pat";
            obj.hidden = 1;
            tpp.script("sendbox", "pat", "color", 12);
        }
        if (!tpp.getnamed("thispatcher")) {
            obj = tpp.newdefault(ar[0], ar[1] + 21, "thispatcher");
            obj.rect = [
                obj.rect[0],
                obj.rect[1],
                obj.rect[0] + 107,
                obj.rect[3],
            ];
            obj.varname = "thispatcher";
            obj.hidden = 1;
            obj.message("toolbarvisible", 0);
            tpp.script("sendbox", "thispatcher", "color", 12);
        }
        if (!tpp.getnamed("pattrmarker")) {
            obj = tpp.newdefault(ar[0], ar[1] + 42, "pattrmarker", "no");
            obj.rect = [
                obj.rect[0],
                obj.rect[1],
                obj.rect[0] + 107,
                obj.rect[3],
            ];
            obj.varname = "pattrmarker";
            obj.hidden = 1;
            tpp.script("sendbox", "pattrmarker", "color", 12);
        }
        if (!tpp.getnamed("autopattr")) {
            obj = tpp.newdefault(ar[0], ar[1] + 63, "autopattr", "autopattr");
            obj.rect = [
                obj.rect[0],
                obj.rect[1],
                obj.rect[0] + 107,
                obj.rect[3],
            ];
            obj.hidden = 1;
            obj.varname = "autopattr";
            tpp.script("sendbox", "autopattr", "color", 12);
        }
        if (tpp.getnamed("pat")) {
            obj = tpp.getnamed("pat");
            obj.message("savemode", 0);
            obj.message("changemode", 1);
            obj.message("notifymode", 1);
            obj.message("autorestore", 0);
            obj.message("activewritemode", 1);
            obj.message("outputmode", 1);
        }
    }
    this.patcher
        .getnamed("pf_thispatcher")
        .message("send", "parent::thispatcher");
    this.patcher
        .getnamed("pf_thispatcher")
        .message("window", "constrain", 10, 10, 8000, 8000);
    this.patcher.getnamed("pf_thispatcher").message("window", "exec");

    this.patcher.getnamed("pf_pat").message("send", "parent::pat");

    // parameter changes → [ll.preset]
    const pf_presets = this.patcher.getnamed("pf_presets");
    if (pf_presets && tpp.getnamed("presets") && tpp.getnamed("presets").maxclass === "ll.preset")
        pf_presets.message("send", "parent::presets");

    if (tpp.getnamed("inputs~")) tpp.remove(tpp.getnamed("inputs~"));
}

function create_rest() {
    const pat = act_patcher.getnamed("pat");
    const ar = act_rect;
    const pr = pat.rect;
    const tpp = act_patcher;

    if (!tpp.getnamed("pf")) {
        const pf = tpp.newdefault(
            pr[0],
            pr[1] + 21,
            "pattrforward",
            "act::in2"
        );
        pf.varname = "pf";
        pf.hidden = 1;
        tpp.hiddenconnect(pat, 0, pf, 0);
    }

    if (!tpp.getnamed("sub")) {
        let obj_sub = tpp.newdefault(
            ar[0],
            ar[1] + 150,
            "p",
            act_args.name + "_sub"
        );
        obj_sub.varname = "sub";
        obj_sub.hidden = 1;

        const subp = obj_sub.subpatcher();
        subp.wind.location = [200, 100, 700, 500];
        obj_sub = subp.newdefault(10, 20, "thispatcher");
        obj_sub.varname = "subTP";
        subp.locked = 1;
    }
    messnamed("ll_p_reset", "bang");
}

// Momentary buttons (snap@'s "next") act when their value is set, so presets
// would "press" them: in these acts they are never recalled.
const MOMENTARY_NOT_RECALLED_ACTS = ["snap@"];

function isMomentary(obj) {
    if (MOMENTARY_NOT_RECALLED_ACTS.indexOf(act_args.name) < 0) return false;
    if (!obj || !obj.maxclass) return false;
    if (obj.maxclass === "button") return true;
    if (obj.maxclass === "textbutton") return !obj.getattr("mode"); // 0 = button, 1 = toggle
    return false;
}

// Parameters that slot recalls must never change (they are still saved and
// restored on load). snap@'s act list: recalling a slot must not change which acts it drives.
const NEVER_RECALLED = { "snap@": ["selected_acts"] };

function isNeverRecalled(name) {
    const list = NEVER_RECALLED[act_args.name];
    return !!list && list.indexOf(name) > -1;
}

function deactivateNeverRecalled() {
    const pat = act_patcher.getnamed("pat");
    const list = NEVER_RECALLED[act_args.name];
    if (pat && list) list.forEach((n) => pat.message("active", n, 0));
}

function deactivateMomentary() {
    const pat = act_patcher.getnamed("pat");
    if (!pat) return;
    const names = [];
    act_patcher.apply((obj) => {
        if (obj.varname && isMomentary(obj)) names.push(obj.varname);
        return true;
    });
    names.forEach((n) => pat.message("active", n, 0));
}

function first_dump() {
    obj_pat = act_patcher.getnamed("pat");
    [
        ["active", "preset-ramp", 0],
        ["active", "presets", 0],
        ["active", "act", 0],
        ["active", "ll.blues", 0],
        ["savemode", 0],
        ["changemode", 1],
        ["notifymode", 1],
        ["autorestore", 0],
        ["activewritemode", 1],
        ["outputmode", 1],
    ].forEach((msgs) => {
        obj_pat.message(...msgs);
    });
    deactivateMomentary();
    deactivateNeverRecalled();
    obj_pat.message("dump");
}

function make_live() {
    // post("live.ppooll\n");
    if(ll_global.nested_patcher){
        const name = act_args.name === "ho_st" ? "ppooll_host" : act_args.name
        const coords = [...ll.getPatcherRectFromMaxpat(`${name}.maxpat`)]
        act_patcher.box.rect = [
            coords[0],
            coords[1],
            coords[2] + coords[0],
            coords[3] + coords[1]
        ]
        // return;
    } else {
        ll_global.live_ppooll_patcher.message("script", "bringtofront", act_name_index);
        messnamed(act_name_index, "TP", "front");
        messnamed(act_name_index, "TP", "window", "flags", "float");
        messnamed(act_name_index, "TP", "window", "exec");
    }

    // if this is the ho_st hide defined objects
    if (act_args.name === "ho_st") {
        // post("create ho_st1");
        var TO_HIDE = ["audioON/OFF"];

        for (var i = 0; i < TO_HIDE.length; i++) {
            if (act_patcher.getnamed(TO_HIDE[i])) {
                act_patcher.message("script", "hide", TO_HIDE[i]);
            }
        }
        if(ll_global.nested_patcher) {
            var NESTED_TO_HIDE = ["screen"];

            for (var i = 0; i < NESTED_TO_HIDE.length; i++) {
                if (act_patcher.getnamed(NESTED_TO_HIDE[i])) {
                    act_patcher.message("script", "hide", NESTED_TO_HIDE[i]);
                }
            }
            messnamed("ll_live_nested", 1);
        }
    }
}

//
// ############################################################### TEXT (presets text editor)
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

// helper to convert col, row to index (String, like in dict)
function linearIndex(col, row) {
    const cols = TEXT_dimensions[0];
    return (row * cols + col + 1).toString();
}

// calculate the columns, rows and total size of TEXT (number of clickable preset squares)
function calc_TEXT_dimensions() {
    const obj_presets = act_patcher.getnamed("presets");
    let boxsize = 0;
    if (obj_presets) {
        if (obj_presets.getattr("boxsize")) {
            boxsize = obj_presets.getattr("boxsize");
        } else if (
            obj_presets.getattr("jsarguments") &&
            obj_presets.getattr("jsarguments")[0]
        ) {
            boxsize = obj_presets.getattr("jsarguments")[0] + 1;
        }

        if (boxsize > 0) {
            const rect = obj_presets.getattr("patching_rect");
            TEXT_dimensions = [
                Math.round(rect[2] / boxsize) - 1,
                Math.round(rect[3] / boxsize),
            ];
            TEXT_size = TEXT_dimensions[0] * TEXT_dimensions[1];
            return;
        }
    }

    TEXT_dimensions = [0, 0];
    TEXT_size = 0;
}

// from jit.cellblock
function from_TEXT_cellblock(col, row, text) {
    if (!TEXT_dimensions || TEXT_dimensions.length === 0) return;

    const indexStr = linearIndex(col, row);

    if (!text || text.trim() === "") {
        delete TEXT_data[indexStr];
    } else {
        TEXT_data[indexStr] = `${text}`;
    }
}

function recall_TEXT_from_dict(deviceName, presetName, path) {
    // first check for pattrstorage
    const presetsDict = new Dict();
    presetsDict.import_json(path);
    const presetsJSON = JSON.parse(presetsDict.stringify());

    if (presetsJSON.pattrstorage && presetsJSON.pattrstorage.TEXT) {
        const temp_TEXT = presetsJSON.pattrstorage.TEXT;
        // post("read from preset json --", JSON.stringify(temp_TEXT), "\n")
        if (temp_TEXT.fontsize !== undefined) {
            TEXT_fontsize = temp_TEXT.fontsize;
            delete temp_TEXT.fontsize;
        }
        TEXT_data = { ...temp_TEXT };
        update_TEXT();
        return;
    }

    if (!presetName)
        // folder environments will not provide a presetName
        return;

    // in ../ppooll_presets/presets_text.json ?
    const temp = new Dict();
    temp.import_json(`${ll_global.paths.user}/presets_text.json`);

    const preset_TEXT = JSON.parse(temp.stringify());
    if (preset_TEXT[act_args.name] && preset_TEXT[act_args.name][presetName]) {
        //post("has TEXT, recall\n");
        const temp = new Dict();
        temp.import_json(`${ll_global.paths.user}/presets_text.json`);

        const root = JSON.parse(temp.stringify());
        if (!root[act_args.name] || !root[act_args.name][presetName]) return;

        const data = root[act_args.name][presetName];

        if (data.fontsize !== undefined) {
            TEXT_fontsize = data.fontsize;
            delete data.fontsize;
        }

        TEXT_data = { ...data };
        update_TEXT();
    }
}

// update editor patcher and presets UI
function update_TEXT() {
    try {
        editTEXT("fontsize", TEXT_fontsize);
        calc_TEXT_dimensions();

        editTEXT("grid", "cols", TEXT_dimensions[0]);
        editTEXT("grid", "rows", TEXT_dimensions[1]);
        editTEXT(
            "grid",
            "size",
            TEXT_dimensions[0] * 20,
            TEXT_dimensions[1] * 20
        );

        const TEXT_presetsUI = [];
        for (let i = 0; i < TEXT_size; i++) {
            const iStr = (i + 1).toString();
            const text = TEXT_data[iStr] || " ";
            const cols = TEXT_dimensions[0];
            const row = Math.floor(i / cols);
            const col = i % cols;
            TEXT_presetsUI.push(text);
            editTEXT("grid", "set", col, row, text);
        }
        const presetsObj = act_patcher.getnamed("presets");
        if (presetsObj) {
            const d = new Dict();
            d.set("fontsize", TEXT_fontsize);
            d.set("text", [...TEXT_presetsUI]);
            presetsObj.message("set_TEXT_data", d.name);
        }
    } catch (e) {
        post("error update_TEXT? \n");
    }
}

function change_TEXT(...args) {
    const msgs = Array.isArray(args) ? args : [args];
    const msg_name = msgs.shift();

    if (TEXT_updating) return;

    TEXT_updating = true;

    if (msg_name === "fontsize") {
        TEXT_fontsize = msgs[0];
        update_TEXT();
    } else if (msg_name === "numbers") {
        // TODO
    } else if (msg_name === "grid") {
        from_TEXT_cellblock(...msgs);
        update_TEXT();
    } else if (msg_name === "clearText") {
        clearTEXT();
        update_TEXT();
    } else if (msg_name === "refresh") {
        update_TEXT();
    }
    TEXT_updating = false;
}

function editTEXT(msg, ...args) {
    const obj = this.patcher
        .getnamed("edit_preset_TEXT")
        .subpatcher()
        .getnamed("route");
    if (!obj) {
        post("edit_preset_TEXT not found\n");
        return;
    }
    obj.message(msg, ...args);
}

function clearTEXT() {
    TEXT_data = {};
    TEXT_updating = false;
    const obj = this.patcher
        .getnamed("edit_preset_TEXT")
        .subpatcher()
        .getnamed("route");
    if (!obj) {
        post("edit_preset_TEXT not found\n");
        return;
    }
    obj.message("grid", "clear", "all");
}

// ########################################################################## SPECIALS
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

// Handle special messages from named [routepass] 'in2'
let is_setting_pres_menu = false;
function _in2(...args) {
    //post("in2", args); post()
    const msg = args.shift();

    if (msg === "act::active_store") {
        // 0 / 1: the switch (echoed back by pattrstorage)
        // client names: a recalled slot's parameter set
        const vals = Array.isArray(args) ? args : [args];
        const isSwitch =
            vals.length === 1 &&
            (vals[0] === 0 || vals[0] === 1 || vals[0] === true || vals[0] === false);

        const newActiveStore = isSwitch
            ? Boolean(vals[0])
            : vals.some(
                  (a) =>
                      typeof a === "string" &&
                      a.trim() !== "" &&
                      a !== "_" &&
                      a !== "act::active_store"
              );

        const changed = Boolean(isActiveStore) !== newActiveStore;
        if (changed) {
            isActiveStore = newActiveStore ? 1 : 0;
            title_menu.message(
                "checkitem",
                Object.keys(title_menu_options).indexOf("active_store"),
                isActiveStore
            );
        }
        // a recalled list: put the switch back
        if (!isSwitch)
            act_patcher.getnamed("pat").message("act::active_store", isActiveStore);
        // only on a change: this can run inside a recall
        if (changed && isReady) sendPresetsState();
        return;
    }

    if (!isReady) return;

    if (msg === "act::title_menu" && !is_llenviread) {
        set_title_menu(args[0]);
    } else if (msg === "act::tetris_menu") {
        set_tetris_menu(args[0]);
    } else if (msg === "act::pres_menu" && !is_setting_pres_menu) {
        //if(args == "clear!") obj_pat.message("act::active_store","_");  //== better than === here
        is_setting_pres_menu = true;
        try {
            set_preset_menu(Array.isArray(args) ? args : [args]);
        } finally {
            is_setting_pres_menu = false; // an error must not lock the menu
        }
    }
}

// special messages from pattrstorage
let temp_client_list = []; // for special "client" messages
function from_pat(...args) {
    const msg = args.shift();
    // post('from_pat', msg, args, "\n")
    if (msg === "client_add") {
        const client_name = args[0];
        messnamed(`::${act_name_index}::client_add`, client_name);
        if (isReady) sendPresetsState();
    } else if (msg === "read") {
        const file_name = args[0];
        const shouldGetSlotList = args[1];
        messnamed(
            `::${act_name_index}::pstoread`,
            file_name,
            shouldGetSlotList,
            preset_read_source
        );
        act_patcher.getnamed("pat").message("getslotlist");
        if (ll_global.pat && ll_global.pat[act_name_index])
            ll_global.pat[act_name_index][msg] = args; // always store pat values
    } else if (msg === "slotlist") {
        const obj_presets = act_patcher.getnamed("presets");
        if (obj_presets) {
            obj_presets.message("slotlist", ...args);
        }
        if (ll_global.pat && ll_global.pat[act_name_index])
            ll_global.pat[act_name_index][msg] = args; // always store pat values
    } else if (msg === "active") {
        // post("active", ...args);
        const param = args.shift();
        const isActive = args.shift();
        // post("isActive?", param, isActive, "\n");
        ll_global.pat[act_name_index].activelist[param] = isActive;
    } else if (msg === "clientlist") {
        const param = args.shift();
        if (param === "done") {
            ll_global.pat[act_name_index].clientlist = temp_client_list;
            temp_client_list = [];
        } else {
            temp_client_list.push(param);
        }
    } else if (msg === "priority") {
        const param = args.shift();
        const value = args.shift();
        ll_global.pat[act_name_index].priority[param] = value;
    }
}

function windpos(x, y) {
    if(ll_global.nested_patcher){
        let w = [...act_patcher.box.rect];
        w = [
            x + w[0],
            y + w[1],
            x + w[2],
            y + w[3],
        ];
        act_patcher.box.rect = w;
        return
    }

    const w = act_patcher.wind;
    w.location = [
        x + w.location[0],
        y + w.location[1],
        x + w.location[2],
        y + w.location[3],
    ];
    // post("windpos", x, y, w.location, "\n")
}

function getloc(a, o) {
    if (o) messnamed(a, act_patcher.getnamed(o).rect); //objects varname
    else messnamed(a, 
        ll_global.nested_patcher
        ? act_patcher.box.rect
        : act_patcher.wind.location
    ); //window
}

function setloc(x, y, o) {
    if (o) {
        //an object
        var obj = act_patcher.getnamed(o);
        obj.rect = [
            x,
            y,
            obj.rect[2] - obj.rect[0] + x,
            obj.rect[3] - obj.rect[1] + y,
        ];
        //post(o, obj.rect, "\n");
    } else {
        if(ll_global.nested_patcher){
            const loc = act_patcher.box.rect;
            act_patcher.box.rect = [
                x,
                y,
                loc[2] - loc[0] + x,
                loc[3] - loc[1] + y,
            ];
            return
        }
        const loc = act_patcher.wind.location;
        act_patcher.wind.location = [
            x,
            y,
            loc[2] - loc[0] + x,
            loc[3] - loc[1] + y,
        ];
    }
}

function setwin(a) {
    rect = arrayfromargs(arguments);
    //post ("SW", a, rect);
    if(ll_global.nested_patcher){
        act_patcher.box.rect = rect
        return
    }
    act_patcher.wind.location = rect;
}

function wsize(width, height) {
    //post("wsize");
    if(ll_global.nested_patcher){
        const l = act_patcher.box.rect;
        act_patcher.box.rect = [
            l[0],
            l[1],
            l[0] + (width > 0 ? width : 0),
            l[1] + height,
        ];
        return
    }
    const l = act_patcher.wind.location;
    act_patcher.wind.location = [
        l[0],
        l[1],
        l[0] + (width > 0 ? width : 0),
        l[1] + height,
    ];
}

function sendto(...args) {
    let msg = [...args];
    let prep = 0;
    let prep_mess = 0;
    let send1 = 0;

    if (msg[0] === "send1") {
        msg.shift();
        send1 = 1;
    }
    if (msg[0] === "prepend") {
        prep = msg.shift();
        prep_mess = msg.shift();
    }

    const dest = msg.shift();

    msg = Array.isArray(msg) ? msg : [msg];

    const obj_gate = (this.patcher
        .getnamed("sendto")
        .subpatcher()
        .getnamed("sendto_gate")); //this.patcher.getnamed("sendto_gate");
    const obj_forward = this.patcher
        .getnamed("sendto")
        .subpatcher()
        .getnamed("sendto_forward");
    const obj_prepend = this.patcher
        .getnamed("sendto")
        .subpatcher()
        .getnamed("sendto_prepend");
    const obj_pat = act_patcher.getnamed("pat");

    // until the gate is set back, every pattrstorage reply goes to dest
    in_sendto++;
    try {
        obj_gate.message(prep ? 1 : send1 ? 3 : 2);
        obj_prepend.message("set", prep_mess);
        obj_forward.message("send", dest);
        obj_pat.message(...msg);
    } finally {
        obj_gate.message(4);
        obj_forward.message("send", "no");
        in_sendto--;
    }
}

function actname(to) {
    messnamed("actname", act_name_index);
    messnamed("::actname", "::" + act_name_index + "::");
    if (to === "to") post("actname to seems useless\n");
}

// ############################################################### active_store
// ##########################################################################################
// ##########################################################################################
// ##########################################################################################

function active_set(...args) {
    if (!isActiveStore) return;
    obj_pat = act_patcher.getnamed("pat");
    // post("active_set", args, "\n");

    const msg = args.shift();
    const slot = args.shift();

    if (msg === "store") {
        let pat_activelist = ll_global.pat[act_name_index].getactivelist();

        if (pat_activelist.length === 0) pat_activelist = "_";
        obj_pat.message(
            "setstoredvalue",
            "act::active_store",
            slot,
            pat_activelist
        );
    } else if (msg === "recall") {
        // get_active_store can't query pattrstorage: refresh the list now
        ll_global.pat[act_name_index].getclientlist();
        sendto(
            "prepend",
            "get_active_store",
            `${act_args.hash}actui`,
            "getstoredvalue",
            "act::active_store",
            slot
        );
        sendPresetsState();
    }
}

// Runs inside sendto(): querying pattrstorage here would call this again forever,
// so it uses the cached client list and ignores nested calls.
let in_get_active_store = false;
function get_active_store(...args) {
    if (in_get_active_store) return;
    in_get_active_store = true;

    const msg = args.shift();
    // post("recall_active_store", args, "\n");
    let active_params = args
        .filter((p) => typeof p === "string" && p !== "act::active_store" && p !== "_")
        .map((p) => {
            if (p.includes("::")) {
                //hack to activate subpatcher first
                obj_pat.message("active", p.split("::")[0], 1);
            }
            return p;
        });

    const clients = (ll_global.pat[act_name_index] && ll_global.pat[act_name_index].clientlist) || [];
    clients.forEach((client) => {
        if (client === "act::active_store") return;

        let active = active_params.indexOf(client) > -1 && !isNeverRecalled(client);
        // post("setactive", client, active, "\n");
        obj_pat.message("active", client, active ? 1 : 0); // set parameter's activ_state
    });

    in_get_active_store = false;
}