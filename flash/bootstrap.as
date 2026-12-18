var socket = new XMLSocket();

var SHELL = new Object();
var INTERFACE = new Object();
var AIRTOWER = new Object();
var language = new Object();
var cookie = new Object();
var listeners = new Object();
cookie.mode = 1;
cookie.leave_room = "";

var player_colours = new Object();
player_colours[0] = "0x003366";
player_colours[1] = "0x003366";
player_colours[2] = "0x009900";
player_colours[3] = "0xFF3399";
player_colours[4] = "0x333333";
player_colours[5] = "0xCC0000";
player_colours[6] = "0xFF6600";
player_colours[7] = "0xFFCC00";
player_colours[8] = "0x660099";
player_colours[9] = "0x996600";
player_colours[10] = "0xFF6666";
player_colours[11] = "0x006600";
player_colours[12] = "0x0099CC";
player_colours[13] = "0x8AE302";
player_colours[14] = "0x93A0A4";
player_colours[15] = "0x02A797";

var musicURL = "";
var musicClip;

function stopMusic()
{
    if(!musicURL.length)
    {
        return false;
    }
    musicClip.removeMovieClip();
    musicURL = "";
    return true;
}
function playMusicURL(swfURL)
{
    if(swfURL.length)
    {
        musicClip = createEmptyMovieClip("music", 9999);
        musicURL = swfURL;
        musicClip.loadMovie(swfURL);
        return true;
    }
    stopMusic();
    return false;
}

function getCurrentShell() {
    return SHELL;
}

function getGameContentPath() {
    return "content";
}

function getLocalizedString(str) {
    return language[str];
}

function replace(what, _with, input_string)
{
   return input_string.split(what).join(_with);
}

function nothing() {
    return undefined;
}

function setPlayerColoursObject(obj)
{
   player_colours = obj;
}
function getPlayerColoursObject()
{
   return player_colours;
}
function getPlayerHexFromId(id)
{
    return player_colours[id];
}

function getCookie() {
    return cookie;
}

function isItemInMyInventory() {
    return true;
}

SHELL.getGameContentPath = getGameContentPath;
SHELL.getLocalizedString = getLocalizedString;
SHELL.replace = replace;
SHELL.getCurrentServerRoomId = nothing;
SHELL.getPlayerHexFromId = getPlayerHexFromId;
SHELL.stopGameMusic = stopMusic;
SHELL.getCookie = getCookie;
SHELL.joinGameFromIglooStatus = false;
SHELL.setJoinGameFromIgloo = nothing;
SHELL.sendJoinPlayerIgloo = nothing;
SHELL.sendJoinRoom = nothing;
SHELL.getInventoryObjectById = nothing;
SHELL.getMyInventoryArray = nothing;
SHELL.isItemInMyInventory = isItemInMyInventory;

function getCurrentInterface() {
    return INTERFACE;
}

function showPrompt(type, message) {
    if (type == "ok") {
        flash.external.ExternalInterface.call("onGameFinished", message);
    }
}

INTERFACE.showPrompt = showPrompt;
INTERFACE.showEndGameScreen = nothing;

function getCurrentEngine() {
    return undefined;
}

function send(ext, msg, args) {
    var argString = typeof(args) == "string" ? args : args.join("%");
    socket.send("xt%" + msg + "%" + argString);
}

function addListener(msg, fn, scope) {
    var listenersArray = listeners[msg];
    if (listenersArray !== undefined) {
        var index = -1;
        for (var i = 0; i < listenersArray.length; i++) {
            if (listenersArray[i].func == fn) {
                index = i;
            }
        }

        if (index != -1) {
            return;
        }
    } else {
        listenersArray = [];
        listeners[msg] = listenersArray;
    }

    listenersArray.push({ func: fn, scope: scope });
}

function updateListeners(msg, obj) {
    var listenersArray = listeners[msg];
    if (listenersArray == undefined || listenersArray.length == 0) {
        return false;
    }
    for (var i = 0; i < listenersArray.length; i++) {
        var fn = listenersArray[i];
        !fn.scope ? fn.func(obj) : fn.func.call(fn.scope, obj);
    }
    return true;
}

function onData(msg) {
    var data = msg.split("%");
    var type = data[0];
    data[0] = -1;
    updateListeners(type, data);
}

function getCurrentAirtower() {
    return AIRTOWER;
}

AIRTOWER.send = send;
AIRTOWER.addListener = addListener;

_global.getCurrentShell = getCurrentShell;
_global.getCurrentInterface = getCurrentInterface;
_global.getCurrentEngine = getCurrentEngine;
_global.getCurrentAirtower = getCurrentAirtower;

socket.onData = onData;

socket.connect(_root.ip,_root.port);
socket.send("IDENTIFY:swf");
var isSpec = _root.spec == "1";
var room = _root.room;
if(isSpec)
{
   socket.send("SPECTATE:" + room);
}
else
{
   socket.send("JOIN:" + room + ":" + _root.session);
}

com.clubpenguin.util.Loader.setLocaleVersion(undefined);
com.clubpenguin.util.Loader.setLocale(1);
var movies = [isSpec ? "spec.swf" : "card.swf","walk.swf","ambient.swf"];
com.clubpenguin.util.Loader.loadAllMovies(this,movies);

playMusicURL(_root.music + ".swf");