outlets = 1;
var ll_global = new Global("ppooll");
function anything() {
    let keys = Object.keys(ll_global.state).filter(
        (act_name) => ll_global.state[act_name].class === "control@"
    );
    outlet_dictionary(0, {"items": keys });
}