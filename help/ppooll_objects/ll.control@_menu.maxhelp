{
    "patcher": {
        "fileversion": 1,
        "appversion": {
            "major": 9,
            "minor": 2,
            "revision": 1,
            "architecture": "x64",
            "modernui": 1
        },
        "classnamespace": "box",
        "rect": [ 456.0, 283.0, 603.0, 504.0 ],
        "subpatcher_template": "Untitled3_template",
        "boxes": [
            {
                "box": {
                    "filename": "ll.control@_menu.js",
                    "id": "obj-37",
                    "maxclass": "newobj",
                    "numinlets": 1,
                    "numoutlets": 1,
                    "outlettype": [ "" ],
                    "patching_rect": [ 191.0, 143.0, 130.0, 22.0 ],
                    "saved_object_attributes": {
                        "embed": 0,
                        "parameter_enable": 0
                    },
                    "text": "v8 ll.control@_menu.js",
                    "textfile": {
                        "filename": "ll.control@_menu.js",
                        "flags": 0,
                        "embed": 0,
                        "autowatch": 1
                    }
                }
            },
            {
                "box": {
                    "id": "obj-35",
                    "maxclass": "newobj",
                    "numinlets": 0,
                    "numoutlets": 1,
                    "outlettype": [ "" ],
                    "patching_rect": [ 191.0, 100.0, 48.0, 22.0 ],
                    "text": "r acting"
                }
            },
            {
                "box": {
                    "bgcolor": [ 0.1607843137254902, 0.1607843137254902, 0.1607843137254902, 0.0 ],
                    "checkmode": 1,
                    "color": [ 0.3568627450980392, 0.5686274509803921, 0.8509803921568627, 1.0 ],
                    "fontface": 0,
                    "fontname": "Arial",
                    "fontsize": 12.0,
                    "id": "obj-34",
                    "items": [ "control@1", ",", "control@2", ",", "control@3" ],
                    "maxclass": "ll.menu",
                    "numinlets": 1,
                    "numoutlets": 3,
                    "outlettype": [ "", "", "" ],
                    "parameter_enable": 0,
                    "patching_rect": [ 191.0, 186.0, 83.0, 19.0 ],
                    "pattrmode": 1,
                    "prefix": "",
                    "varname": "control@_menu[1]"
                }
            }
        ],
        "lines": [
            {
                "patchline": {
                    "destination": [ "obj-37", 0 ],
                    "source": [ "obj-35", 0 ]
                }
            },
            {
                "patchline": {
                    "destination": [ "obj-34", 0 ],
                    "source": [ "obj-37", 0 ]
                }
            }
        ],
        "autosave": 0
    }
}