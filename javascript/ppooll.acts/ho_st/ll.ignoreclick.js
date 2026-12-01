// handle clicks from ho_st screen (background)

outlets = 1;
var vbox;
var selected;
var this_wind, next_wind;

function ignore() {
    vbox = this.patcher.parentpatcher.getnamed("LCD");
    if (vbox) {
        vbox.ignoreclick = 1;
    }
}

function respond() {
    vbox = this.patcher.parentpatcher.getnamed("LCD");
    if (vbox) {
        vbox.ignoreclick = 0;
    }
}

function back() {
    this_wind = this.patcher.parentpatcher.wind;
    this_wind.sendtoback();
}

function front() {
    this_wind = this.patcher.parentpatcher.wind;
    this_wind.bringtofront();
}

function next() {
    this_wind = this.patcher.parentpatcher.wind;
    next_wind = w.next;
    post(next_wind.location);
}
