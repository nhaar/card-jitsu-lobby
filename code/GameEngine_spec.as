class com.clubpenguin.games.card.GameEngine extends com.clubpenguin.util.StateMachine
{
   var award;
   var bGameOver;
   var bGameStarted;
   var bHelpOn;
   var battleController;
   var clientProxy;
   var clock;
   var dLearningManager;
   var endOfGameStampObject;
   var iFirstRoundTweens;
   var iRound;
   var leave_room;
   var mode;
   var myPlayer;
   var oGameAwardData;
   var oGameOverData;
   var opponent;
   var playerList;
   var powerController;
   var seatMap;
   var sequence;
   var stampInfoAbort;
   static var instance;
   static var root_mc;
   static var CLASS_PACKAGE = "com.clubpenguin.games.card";
   static var CLASS_NAME = "GameEngine";
   static var AIRTOWER = _global.getCurrentAirtower();
   static var INTERFACE = _global.getCurrentInterface();
   static var ENGINE = _global.getCurrentEngine();
   static var SHELL = _global.getCurrentShell();
   static var MODE_FRD = 1;
   static var MODE_EXP = 2;
   static var MODE_SEN = 3;
   static var AWARD_FILE = _global.getCurrentShell().getGameContentPath() + "/card/award/award.swf";
   static var AWARD_ITEM = [null,4025,4026,4027,4028,4029,4030,4031,4032,4033,104];
   var __classPackage = com.clubpenguin.games.card.GameEngine.CLASS_PACKAGE;
   var __className = com.clubpenguin.games.card.GameEngine.CLASS_NAME;
   var leaveGameCalled = false;
   function GameEngine(gameMovie)
   {
      // Initializes the Card-Jitsu game controllers, network listeners, UI callbacks, and state machine.
      super();
      com.clubpenguin.games.card.GameEngine.root_mc = gameMovie;
      com.clubpenguin.games.card.GameEngine.instance = this;
      this.sequence = new com.clubpenguin.util.Sequence();
      this.clock = new com.clubpenguin.games.card.Clock(com.clubpenguin.games.card.GameEngine.root_mc.mc_clock);
      this.clock.addEventListener(com.clubpenguin.games.card.Clock.TIME_UP,com.clubpenguin.util.Delegate.create(this,this.onTimeOut));
      this.battleController = new com.clubpenguin.games.card.BattleController(com.clubpenguin.games.card.GameEngine.root_mc);
      this.battleController.addEventListener(com.clubpenguin.games.card.BattleController.FILE_LOADED,com.clubpenguin.util.Delegate.create(this,this.onBattleLoaded));
      this.battleController.addEventListener(com.clubpenguin.games.card.BattleController.BATTLE_DONE,com.clubpenguin.util.Delegate.create(this,this.onBattleDone));
      this.powerController = new com.clubpenguin.games.card.PowerController(this,this.sequence,com.clubpenguin.games.card.GameEngine.root_mc.pows_mc);
      this.clientProxy = new com.clubpenguin.games.card.ClientProxy(this);
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_GET_GAME,com.clubpenguin.util.Delegate.create(this,this.onGetGame));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_JOIN_GAME,com.clubpenguin.util.Delegate.create(this,this.onJoinGame));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_UPDATE_GAME,com.clubpenguin.util.Delegate.create(this,this.onUpdateGame));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_START_GAME,com.clubpenguin.util.Delegate.create(this,this.onStartGame));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_GAME_MOVE,com.clubpenguin.util.Delegate.create(this,this.onGameMove));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_CLOSE_GAME,com.clubpenguin.util.Delegate.create(this,this.onCloseGame));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_LEAVE_GAME,com.clubpenguin.util.Delegate.create(this,this.onLeaveGame));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_GAME_OVER,com.clubpenguin.util.Delegate.create(this,this.onGameOver));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_GAME_AWARD,com.clubpenguin.util.Delegate.create(this,this.onGameAward));
      this.clientProxy.addEventListener(com.clubpenguin.games.card.ClientProxy.MESSAGE_STAMP_INFO,com.clubpenguin.util.Delegate.create(this,this.onStampInfoRecieved));
      com.clubpenguin.games.card.GameEngine.root_mc.mc_help.onRollOver = com.clubpenguin.util.Delegate.create(this,this.onHelp);
      com.clubpenguin.games.card.GameEngine.root_mc.mc_help.onRollOut = com.clubpenguin.games.card.GameEngine.root_mc.mc_help.onReleaseOutside = com.clubpenguin.util.Delegate.create(this,this.offHelp);
      com.clubpenguin.games.card.GameEngine.root_mc.btn_close.onRelease = com.clubpenguin.util.Delegate.create(this,this.quitGame);
      this.dLearningManager = new com.disney.dlearning.games.cardjitsu.DLearning(com.clubpenguin.games.card.GameEngine.SHELL.getMyPlayerId());
      this.setupGame();
      this.changeState("stateInit");
   }
   function onGetGame(o)
   {
      // Forwards the server's game-lookup response to the active state.
      this.handleEvent("onGetGame",o);
   }
   function onJoinGame(o)
   {
      // Forwards the server's player-join response to the active state.
      this.handleEvent("onJoinGame",o);
   }
   function onUpdateGame(o)
   {
      // Forwards the server's current-game/player-list update to the active state.
      this.handleEvent("onUpdateGame",o);
   }
   function onStartGame(o)
   {
      // Hides the loading indicator, enters the dealing state, and dispatches the start event.
      this.showLoading(false);
      this.changeState("stateServe");
      this.handleEvent("onStartGame",o);
   }
   function onGameMove(o)
   {
      if (o.instr == "deal")
      {
         this.handleDeal(o.data);
      }
      else if (o.instr == "pick")
      {
         this.handlePick(o.data);
      }
      else
      {
         this.handleEvent("onGameMove",o)
      }
   }
   function onCloseGame(o)
   {
      // Marks the game as over, optionally explains that the opponent left, then starts leaving.
      this.bGameOver = true;
      var quitMessage;
      if(!this.leaveGameCalled)
      {
         quitMessage = _global.getCurrentShell().getLocalizedString("player_quit_prompt");
         quitMessage = _global.getCurrentShell().replace("%name%",o.nickname,quitMessage);
         _global.getCurrentInterface().showPrompt("ok",quitMessage);
      }
      this.leaveGame();
   }
   function onLeaveGame(o)
   {
      // Closes the game after the server confirms the leave request.
      _root.closeGame();
   }
   function onGameOver(o)
   {
      // Forwards the game-over result to the active state.
      this.handleEvent("onGameOver",o);
   }
   function onGameAward(o)
   {
      // Stores the earned rank and adds the corresponding award item to the inventory.
      this.oGameAwardData = {rank:o.rank};
      this.addItem(com.clubpenguin.games.card.GameEngine.AWARD_ITEM[o.rank]);
   }
   function onStampInfoRecieved(o)
   {
      // Builds the end-of-game stamp result from the server response; completes a pending leave if needed.
      _global.clearTimeout(this.stampInfoAbort);
      var stampInfo = o.stampInfo;
      this.endOfGameStampObject = new Object();
      this.endOfGameStampObject.isCardJitsu = true;
      this.endOfGameStampObject.is_table = false;
      this.endOfGameStampObject.numberOfGameStamps = parseInt(String(stampInfo.pop()));
      this.endOfGameStampObject.totalNumberOfGameStampsEarned = parseInt(String(stampInfo.pop()));
      var stampIds = new Array();
      var stampIdList = String(stampInfo[0]).split("|");
      var stampId;
      while(stampIdList.length > 0)
      {
         stampId = parseInt(String(stampIdList.pop()));
         if(stampId && !isNaN(stampId))
         {
            stampIds.push(stampId);
         }
      }
      this.endOfGameStampObject.stampIds = stampIds;
      if(this.leaveGameCalled)
      {
         this.leaveGame();
      }
   }
   function onCardLoad(o)
   {
      this.handleEvent("onCardLoad",o);
   }
   function onCardTween(o)
   {
      this.handleEvent("onCardTween",o);
   }
   function onCardPick(o)
   {
      this.handleEvent("onCardPick",o);
   }
   function onCardFlip(o)
   {
      this.handleEvent("flip",o);
   }
   function onBattleLoaded(o)
   {
      this.handleEvent("onBattleLoaded",o);
   }
   function onBattleDone(o)
   {
      this.handleEvent("onBattleDone",o);
   }
   function onTimeOut(o)
   {
      this.handleEvent("onTimeOut",o);
   }
   function onHelp()
   {
      this.handleEvent("onHelp");
   }
   function offHelp()
   {
      this.handleEvent("offHelp");
   }
   function onAwardLoad()
   {
      this.handleEvent("onAwardLoad");
   }
   function onAwardMenuClick(o)
   {
      this.handleEvent("onAwardMenuClick");
   }
   function stateInit(sEvent, utEventData)
   {
      // Waits for the battle assets and lobby responses, then builds the local player and opponent list.
      var player;
      var playerRecord;
      var playerFields;
      var seatId;
      var nickname;
      var colorId;
      var rank;
      if(sEvent != "enter")
      {
         if(sEvent == "onBattleLoaded")
         {
            this.clientProxy.sendGetGameMessage(this.mode);
         }
         else if(sEvent == "onGetGame")
         {
            if(utEventData.numPlayers < utEventData.maxPlayers)
            {
               this.clientProxy.sendJoinGameMessage();
            }
            else
            {
               this.clientProxy.sendUpdateGameMessage();
            }
         }
         else if(sEvent == "onJoinGame")
         {
            // player = new com.clubpenguin.games.card.CardPlayer(utEventData.seatID,utEventData.nickname,com.clubpenguin.games.card.GameEngine.SHELL.getPlayerHexFromId(utEventData.color),utEventData.rank);
            // this.playerList.push(player);
            // this.seatMap[utEventData.seatID] = player;
            // this.myPlayer = player;
         }
         else if(sEvent == "onUpdateGame")
         {
            while(utEventData.players.length > 0)
            {
               playerRecord = utEventData.players.shift();
               playerFields = playerRecord.split("|");
               seatId = playerFields[0];
               nickname = playerFields[1];
               colorId = playerFields[2];
               rank = playerFields[3];
               // if(!this.isPlayerPresent(nickname))
               // {
               player = new com.clubpenguin.games.card.CardPlayer(seatId,nickname,com.clubpenguin.games.card.GameEngine.SHELL.getPlayerHexFromId(colorId),rank);
               this.playerList.push(player);
               this.seatMap[seatId] = player;
               // if(this.opponent == null)
               // {
               //    this.opponent = player;
               // }
               // }
            }
            this.updatePlayerName();
         }
         else if(sEvent == "leave")
         {
         }
      }
   }
   function stateServe(sEvent, utEventData)
   {
      // Deals cards, creates their visuals, and waits until the local player's cards are ready for selection.
      var instruction;
      var dealtCardCount;
      var dealtCardData;
      var cardIndex;
      var cardId;
      var card;
      // State entry: initialize the work for this phase.
       if(sEvent == "enter")
      {
         this.bGameStarted = true;
         this.iRound++;
         if(this.iRound > 1)
         {
            this.clientProxy.sendGameMoveDealMessage("deal",1);
         }
      }
      else if(sEvent == "onStartGame")
      {
         this.ninjaAnimate("walk");
      }
      // The battle animation has finished; continue or end the game.
       else if(sEvent == "onBattleDone")
      {
         this.ninjaAnimate("ambient");
         this.clientProxy.sendGameMoveDealMessage("deal",5);
      }
      // A server move advances the current phase.
       else if(sEvent == "onGameMove")
      {
         if((instruction = utEventData.instr) !== "deal")
         {
            this.log("WARNING - Unhandeled onGameMove instruction: " + this.getCurrentState() + "[" + utEventData.instr + "]");
         }
         else
         {
            dealtCardCount = utEventData.data.shift();
            dealtCardData = utEventData.data;
            cardIndex = 0;
            while(cardIndex < dealtCardData.length)
            {
               this.myPlayer.receiveCard(dealtCardData[cardIndex]);
               cardIndex = cardIndex + 1;
            }
            cardIndex = 0;
            while(cardIndex < dealtCardData.length)
            {
               cardId = dealtCardData[cardIndex].substring(0,dealtCardData[cardIndex].indexOf("|"));
               card = this.myPlayer.findCardByIdFrom(cardId,this.myPlayer.dealts);
               card.createGraphic(com.clubpenguin.games.card.GameEngine.root_mc.cards_mc,this.myPlayer.seat,true);
               card.addEventListener(com.clubpenguin.games.card.Card.CARD_LOADED,com.clubpenguin.util.Delegate.create(this,this.onCardLoad));
               if(com.clubpenguin.games.card.BattleController.POWER_ANIM["pow_" + card.type] != null && com.clubpenguin.games.card.BattleController.POWER_ANIM["pow_" + card.type].loaded == false)
               {
                  this.battleController.loadPowerBattle(card.type);
               }
               cardIndex = cardIndex + 1;
            }
            if(!dealtCardData.length)
            {
               this.changeState("stateInput");
            }
         }
      }
      else if(sEvent == "onCardLoad")
      {
         card = utEventData.target;
         this.sequence.addFunction({i:card,f:"tweenToDealtSlots",p:[this.myPlayer.seat,this.myPlayer.dealtSlots,com.clubpenguin.games.card.Layout.POS_DEALTS[this.myPlayer.seat]]});
         card.removeEventListener(com.clubpenguin.games.card.Card.CARD_LOADED,this);
         card.addEventListener(com.clubpenguin.games.card.Card.CARD_TWEENED,com.clubpenguin.util.Delegate.create(this,this.onCardTween));
      }
      else if(sEvent == "onCardTween")
      {
         card = utEventData.target;
         card.removeEventListener(com.clubpenguin.games.card.Card.CARD_TWEENED,this);
         card.addEventListener(com.clubpenguin.games.card.Card.CARD_PICKED,com.clubpenguin.util.Delegate.create(this,this.onCardPick));
         card.addEventListener(com.clubpenguin.games.card.Card.CARD_FLIPPED,com.clubpenguin.util.Delegate.create(this,this.onCardFlip));
         if(this.iRound == 1 && instruction < 5)
         {
            return undefined;
         }
         this.changeState("stateInput");
      }
      else if(sEvent == "leave")
      {
      }
   }
   function stateInput(sEvent, utEventData)
   {
      // Accepts a card selection or timeout, then waits for the server to confirm the pick.
      var powerInfo;
      var cardIndex;
      var instruction;
      var seatId;
      var pickedCardId;
      var helpSequence;
      // State entry: initialize the work for this phase.
       if(sEvent == "enter")
      {
         this.myPlayer.lockDealts(false);
         powerInfo = this.powerController.queryD();
         if(powerInfo.receiver == this.myPlayer.seat)
         {
            if(powerInfo.pow == 13)
            {
               this.myPlayer.lockAtrCards("s");
            }
            else if(powerInfo.pow == 14)
            {
               this.myPlayer.lockAtrCards("f");
            }
            else if(powerInfo.pow == 15)
            {
               this.myPlayer.lockAtrCards("w");
            }
         }
         this.startTimeOut();
      }
      else if(sEvent == "onCardPick")
      {
         this.clock.end();
         this.myPlayer.pickCard(utEventData.id);
         this.clientProxy.sendGameMovePickMessage("pick",utEventData.id);
      }
      // The selection timer expired; choose an available card or report a loss.
       else if(sEvent == "onTimeOut")
      {
         cardIndex = 0;
         while(cardIndex < this.myPlayer.dealts.length)
         {
            if(!this.myPlayer.dealts[cardIndex].lock)
            {
               this.myPlayer.dealts[cardIndex].onPick();
               return undefined;
            }
            cardIndex = cardIndex + 1;
         }
         this.log("[ERROR] - NO AVAILABLE CARDS FOR PICK UP - myPlayer.dealts: " + this.myPlayer.dealts);
         this.clientProxy.sendGameMovePickMessage("death",this.opponent.seat);
         this.changeState("stateJudge");
      }
      // A server move advances the current phase.
       else if(sEvent == "onGameMove")
      {
         if((instruction = utEventData.instr) !== "pick")
         {
            this.log("WARNING - Unhandeled onGameMove instruction: " + this.getCurrentState() + "[" + utEventData.instr + "]");
         }
         else
         {
            seatId = utEventData.data.shift();
            pickedCardId = utEventData.data.shift();
            if(this.myPlayer.seat == seatId)
            {
               this.myPlayer.pick.setState("front",com.clubpenguin.games.card.Layout.SCALE_CARD_FLIP);
               this.myPlayer.pick.tweenTo(com.clubpenguin.games.card.Layout.POS_PICKS[seatId].x,com.clubpenguin.games.card.Layout.POS_PICKS[seatId].y,0.5);
               this.changeState("stateJudge");
            }
         }
      }
      else if(sEvent == "onHelp")
      {
         if(this.bHelpOn === false)
         {
            com.clubpenguin.games.card.GameEngine.root_mc.mc_help.gotoAndPlay("down");
            com.clubpenguin.games.card.GameEngine.root_mc.mc_help.mc_menu.tf_help.text = com.clubpenguin.util.LocaleText.getText("help");
            this.bHelpOn = undefined;
            helpSequence = new com.clubpenguin.util.Sequence();
            helpSequence.addDelay(500);
            helpSequence.addFunction({i:this,f:"setHelpStatus",p:[true]});
         }
      }
      else if(sEvent == "offHelp")
      {
         if(this.bHelpOn === true)
         {
            com.clubpenguin.games.card.GameEngine.root_mc.mc_help.gotoAndPlay("up");
            this.bHelpOn = undefined;
            helpSequence = new com.clubpenguin.util.Sequence();
            helpSequence.addDelay(500);
            helpSequence.addFunction({i:this,f:"setHelpStatus",p:[false]});
         }
      }
      // Cache the final result; the end screen is shown after pending animations.
       else if(sEvent == "onGameOver")
      {
         this.bGameOver = true;
         this.oGameOverData = {winseat:utEventData.winseat,ids:utEventData.ids};
         if(utEventData.ids.length == 0)
         {
            this.sequence.addFunction({i:this,f:"changeState",p:["stateOver"]});
         }
      }
      else if(sEvent == "leave")
      {
         com.clubpenguin.games.card.GameEngine.root_mc.mc_help.gotoAndPlay("zero");
         this.bHelpOn = false;
      }
   }
   function stateJudge(sEvent, utEventData)
   {
      // Processes round results and power-card effects, then schedules the battle animation and next state.
      var winningSeat;
      var unusedResultField;
      var winningCard;
      var powerOwner;
      var powerReceiver;
      var powerId;
      var powerArguments;
      var powerData;
      if(sEvent != "enter")
      {
         if(sEvent == "onGameMove")
         {
            switch(utEventData.instr)
            {
               case "judge":
                  winningSeat = utEventData.data.shift();
                  unusedResultField = utEventData.data.shift();
                  winningCard = this.seatMap[winningSeat].pick;
                  this.sequence.addDelay(1000);
                  this.sequence.addFunction({i:this.opponent.pick,f:"flip",p:[0.25]});
                  this.sequence.addDelay(500);
                  this.powerController.doPowPreJudge();
                  if(winningSeat == -1)
                  {
                     this.sequence.addFunction({i:this.myPlayer,f:"cardLose",p:[""]});
                     this.sequence.addFunction({i:this.opponent,f:"cardLose",p:[""]});
                     this.powerController.doPowPostJudge();
                     this.sequence.addFunction({i:this,f:"ninjaBattle",p:[winningCard,winningSeat]});
                     this.dLearningManager.playerLostRound();
                     return;
                  }
                  if(winningSeat == this.myPlayer.seat)
                  {
                     this.sequence.addFunction({i:this.myPlayer,f:"cardWin",p:[""]});
                     this.sequence.addFunction({i:this.opponent,f:"cardLose",p:[""]});
                     this.powerController.doPowPostJudge();
                     this.sequence.addFunction({i:this.myPlayer,f:"arrangeWinCards",p:[]});
                     this.sequence.addFunction({i:this,f:"ninjaBattle",p:[winningCard,winningSeat]});
                     this.dLearningManager.playerWonRound();
                     return;
                  }
                  this.sequence.addFunction({i:this.myPlayer,f:"cardLose",p:[""]});
                  this.sequence.addFunction({i:this.opponent,f:"cardWin",p:[""]});
                  this.powerController.doPowPostJudge();
                  this.sequence.addFunction({i:this.opponent,f:"arrangeWinCards",p:[]});
                  this.sequence.addFunction({i:this,f:"ninjaBattle",p:[winningCard,winningSeat]});
                  this.dLearningManager.playerLostRound();
                  return;
                  break;
               case "power":
                  powerOwner = Number(utEventData.data.shift());
                  powerReceiver = Number(utEventData.data.shift());
                  powerId = Number(utEventData.data.shift());
                  powerArguments = utEventData.data;
                  switch(powerId)
                  {
                     case 1:
                     case 2:
                     case 3:
                        powerData = {owner:powerOwner,receiver:powerReceiver,pow:powerId,round:this.iRound + 1};
                        break;
                     case 4:
                     case 5:
                     case 6:
                     case 7:
                     case 8:
                     case 9:
                     case 10:
                     case 11:
                     case 12:
                     case 19:
                     case 20:
                     case 21:
                     case 22:
                     case 23:
                     case 24:
                        powerData = {owner:powerOwner,receiver:powerReceiver,pow:powerId,rems:powerArguments,round:this.iRound};
                        break;
                     case 13:
                     case 14:
                     case 15:
                        powerData = {owner:powerOwner,receiver:powerReceiver,pow:powerId,round:this.iRound + 1};
                        break;
                     case 16:
                     case 17:
                     case 18:
                        powerData = {owner:powerOwner,receiver:powerReceiver,pow:powerId,round:this.iRound};
                        break;
                     default:
                        this.log("UNRECGONIZED POWER CARD - power: " + powerId,"ERROR");
                  }
                  this.powerController.addPow(powerData);
                  return;
               case "power1":
                  powerOwner = Number(utEventData.data.shift());
                  powerReceiver = Number(utEventData.data.shift());
                  powerId = Number(utEventData.data.shift());
                  powerData = {owner:powerOwner,receiver:powerReceiver,pow:powerId,round:this.iRound};
                  this.powerController.updatePostA(powerData);
                  return;
               default:
                  this.log("WARNING - Unhandeled onGameMove instruction: " + this.getCurrentState() + "[" + utEventData.instr + "]");
                  return;
            }
         }
         else if(sEvent != "flip")
         {
            if(sEvent == "onBattleDone")
            {
               this.ninjaAnimate("ambient");
               if(this.oGameOverData != null)
               {
                  this.sequence.addFunction({i:this,f:"changeState",p:["stateOver"]});
               }
               else
               {
                  this.sequence.addFunction({i:this,f:"changeState",p:["stateServe"]});
               }
            }
            // Cache the final result; the end screen is shown after pending animations.
       else if(sEvent == "onGameOver")
            {
               this.bGameOver = true;
               this.oGameOverData = {winseat:utEventData.winseat,ids:utEventData.ids};
               if(utEventData.ids.length == 0)
               {
                  this.sequence.addFunction({i:this,f:"changeState",p:["stateOver"]});
               }
            }
            else if(sEvent == "leave")
            {
            }
         }
      }
   }
   function stateOver(sEvent, utEventData)
   {
      // Plays the end-game sequence, displays the winner/tie message, and submits the learning score.
      var endGameSound;
      var opponentName;
      var resultMessage;
      // State entry: initialize the work for this phase.
       if(sEvent == "enter")
      {
         com.clubpenguin.games.card.GameEngine.SHELL.stopGameMusic();
         com.clubpenguin.games.card.GameEngine.root_mc.createEmptyMovieClip("soundInstance",com.clubpenguin.games.card.GameEngine.root_mc.getNextHighestDepth());
         endGameSound = new Sound(com.clubpenguin.games.card.GameEngine.root_mc.soundInstance);
         endGameSound.attachSound("end_sfx");
         endGameSound.start();
         if(this.oGameOverData.ids.length != 0)
         {
            this.sequence.addFunction({i:this.seatMap[this.oGameOverData.winseat],f:"showWinCards",p:[this.oGameOverData.winseat,this.oGameOverData.ids]});
            this.sequence.addDelay(1000);
         }
         else
         {
            this.oGameOverData.winseat != this.myPlayer.seat ? this.opponent.pick.terminate() : this.myPlayer.pick.terminate();
         }
         this.sequence.addFunction({i:this,f:"ninjaAnimate",p:["tie",null,true]});
         this.sequence.addDelay(2500);
         opponentName = this.opponent.nickname;
         if(opponentName == "Sensei")
         {
            opponentName = String(com.clubpenguin.util.LocaleText.getText("sensei_label"));
         }
         if(this.oGameOverData.ids.length != 0)
         {
            resultMessage = (this.oGameOverData.winseat != this.myPlayer.seat ? opponentName : this.myPlayer.nickname) + " " + com.clubpenguin.util.LocaleText.getText("win");
         }
         else
         {
            resultMessage = com.clubpenguin.util.LocaleText.getTextReplaced("sudden_death",[this.oGameOverData.winseat != this.myPlayer.seat ? this.myPlayer.nickname : opponentName]) + ", \n" + (this.oGameOverData.winseat != this.myPlayer.seat ? opponentName : this.myPlayer.nickname) + " " + com.clubpenguin.util.LocaleText.getText("win");
         }
         this.sequence.addFunction({i:com.clubpenguin.games.card.GameEngine.INTERFACE,f:"showPrompt",p:["ok",resultMessage,undefined,com.clubpenguin.util.Delegate.create(this,this.leaveGame)]});
         this.dLearningManager.sendScore();
      }
      else if(sEvent == "leave")
      {
      }
   }
   function stateAward(sEvent, utEventData)
   {
      // Loads and displays the belt/final award menu after a game reward is received.
      var awardMovieClip;
      var movieClipLoader;
      var loaderListener;
      // State entry: initialize the work for this phase.
       if(sEvent == "enter")
      {
         this.showLoading(true);
         awardMovieClip = com.clubpenguin.games.card.GameEngine.root_mc.createEmptyMovieClip("mc_award",com.clubpenguin.games.card.GameEngine.root_mc.getNextHighestDepth());
         movieClipLoader = new MovieClipLoader();
         loaderListener = new Object();
         loaderListener.onLoadInit = com.clubpenguin.util.Delegate.create(this,this.onAwardLoad);
         movieClipLoader.addListener(loaderListener);
         movieClipLoader.loadClip(com.clubpenguin.games.card.GameEngine.AWARD_FILE,awardMovieClip);
      }
      else if(sEvent == "onAwardLoad")
      {
         this.showLoading(false);
         this.award = new com.clubpenguin.games.card.AwardMenu(this,com.clubpenguin.games.card.GameEngine.root_mc.mc_award.menus);
         if(this.oGameAwardData.rank < 10)
         {
            this.award.beltID = com.clubpenguin.games.card.AwardMenu.BELTS[this.oGameAwardData.rank];
            this.award.loadMenu(com.clubpenguin.games.card.AwardMenu.MENU_BELT_AWARD);
         }
         else if(this.oGameAwardData.rank == 10)
         {
            this.award.loadMenu(com.clubpenguin.games.card.AwardMenu.MENU_FINAL_WELLDONE);
         }
         else
         {
            com.clubpenguin.util.Debug.log("Wrong Award Data - rank: " + this.oGameAwardData.rank,"ERROR");
         }
      }
      else if(sEvent == "onAwardMenuClick")
      {
         this.award.handleClick(utEventData.click);
      }
      else if(sEvent == "leave")
      {
      }
   }
   function handleEvent(sEvent, utEventData)
   {
      // Dispatches an event to the handler for the current state.
      this[this.getCurrentState()](sEvent,utEventData);
   }
   function handleDeal(o)
   {
      var seatDeal = o[0];
      // Adds the opponent's newly dealt cards and schedules their visual placement.
      var dealtCardCount = o.shift();
      var dealtCardData = o;
      var cardIndex = 0;
      var playerToDeal = this.seatMap[seatDeal];
      while(cardIndex < dealtCardData.length)
      {
         playerToDeal.receiveCard(dealtCardData[cardIndex]);
         cardIndex = cardIndex + 1;
      }
      cardIndex = 0;
      var cardId;
      var card;
      while(cardIndex < dealtCardData.length)
      {
         cardId = dealtCardData[cardIndex].substring(0,dealtCardData[cardIndex].indexOf("|"));
         card = playerToDeal.findCardByIdFrom(cardId,playerToDeal.dealts);
         card.createGraphic(com.clubpenguin.games.card.GameEngine.root_mc.cards_mc,playerToDeal.seat,false);
         this.sequence.addFunction({i:card,f:"tweenToDealtSlots",p:[playerToDeal.seat,playerToDeal.dealtSlots,com.clubpenguin.games.card.Layout.POS_DEALTS[playerToDeal.seat]]});
         card.addEventListener(com.clubpenguin.games.card.Card.CARD_FLIPPED,com.clubpenguin.util.Delegate.create(this,this.onCardFlip));
         if(com.clubpenguin.games.card.BattleController.POWER_ANIM["pow_" + card.type] != null && com.clubpenguin.games.card.BattleController.POWER_ANIM["pow_" + card.type].loaded == false)
         {
            this.battleController.loadPowerBattle(card.type);
         }
         cardIndex = cardIndex + 1;
      }
   }
   function handlePick(o)
   {
      var playerSeat = o[0];
      var playerToPick = this.seatMap[playerSeat];
      var seatId = o.shift();
      var cardId = o.shift();
      playerToPick.pickCard(cardId);
      playerToPick.pick.setState("back",com.clubpenguin.games.card.Layout.SCALE_CARD_FLIP);
      playerToPick.pick.tweenTo(com.clubpenguin.games.card.Layout.POS_PICKS[seatId].x,com.clubpenguin.games.card.Layout.POS_PICKS[seatId].y,0.5);
      playerToPick.pick.addEventListener(com.clubpenguin.games.card.Card.CARD_FLIPPED,com.clubpenguin.util.Delegate.create(this,this.onCardFlip));
   }
   function ninjaAnimate(name, seat, noTieSfx)
   {
      // Runs a ninja animation and refreshes both players' colors and belt colors.
      this.battleController.animate(seat,name,noTieSfx);
      this.battleController.setColor(this.seatMap[0]);
      this.battleController.setBeltColor(this.seatMap[0]);
      this.battleController.setColor(this.seatMap[1]);
      this.battleController.setBeltColor(this.seatMap[1]);
   }
   function ninjaBattle(win, seat)
   {
      // Chooses the tie, power-card, or elemental battle animation from the winning card.
      if(win == undefined)
      {
         this.ninjaAnimate("tie");
      }
      else if(win.pow != 0)
      {
         this.ninjaAnimate("pow_" + win.type,seat);
      }
      else if(win.pow == 0)
      {
         this.ninjaAnimate(win.atr,seat);
      }
      else
      {
         com.clubpenguin.util.Debug.log("Unknown Ninja Battle","ERROR");
      }
   }
   function startTimeOut()
   {
      this.clock.start();
   }
   function setupGame()
   {
      // Resets per-game state and reads the selected game mode and return room from the game cookie.
      this.playerList = new Array();
      this.seatMap = new Array();
      this.myPlayer = null;
      this.opponent = null;
      this.iRound = 0;
      this.iFirstRoundTweens = 0;
      this.bGameStarted = false;
      this.bGameOver = false;
      this.bHelpOn = false;
      this.oGameOverData = null;
      this.oGameAwardData = null;
      this.mode = com.clubpenguin.games.card.GameEngine.SHELL.getCookie(com.clubpenguin.games.card.GameEngine.SHELL.GAME_COOKIE,"game_ninja").mode;
      this.dLearningManager.setMode(this.mode);
      this.leave_room = com.clubpenguin.games.card.GameEngine.SHELL.getCookie(com.clubpenguin.games.card.GameEngine.SHELL.GAME_COOKIE,"game_ninja").room;
   }
   function quitGame()
   {
      // Requests confirmation before leaving an already-started game.
      trace("Cadjitsu GameEngine.quitGame bGameStarted" + this.bGameStarted);
      var quitPrompt;
      if(!this.bGameStarted)
      {
         this.leaveGame();
      }
      else
      {
         quitPrompt = _global.getCurrentShell().getLocalizedString("quit_game_prompt");
         _global.getCurrentInterface().showPrompt("question",quitPrompt,undefined,com.clubpenguin.util.Delegate.create(this,this.leaveGame));
      }
   }
   function leaveGame()
   {
      // Performs the appropriate cleanup/return flow, requesting stamp data when it is not available yet.
      trace("leaveGame: bGameOver=" + this.bGameOver + " endOfGameStampObject=" + this.endOfGameStampObject + " oGameAwardData=" + this.oGameAwardData + " leaveGameCalled=" + this.leaveGameCalled);
      if(this.endOfGameStampObject)
      {
         this.clientProxy.removeAirtowerListeners();
      }
      this.clock.terminate();
      var joinedFromIgloo;
      if(this.oGameAwardData != null && !this.leaveGameCalled)
      {
         this.changeState("stateAward");
      }
      else if(this.endOfGameStampObject)
      {
         this.sequence.cancel();
         joinedFromIgloo = com.clubpenguin.games.card.GameEngine.SHELL.joinGameFromIglooStatus;
         trace("GameEngine endOfGameStampObject.stampIds.length:" + this.endOfGameStampObject.stampIds.length);
         if(this.endOfGameStampObject.stampIds.length > 0)
         {
            if(joinedFromIgloo)
            {
               trace("Joined from igloo, send player to igloo room " + com.clubpenguin.games.card.GameEngine.SHELL.idOfIglooRoomToJoin);
               com.clubpenguin.games.card.GameEngine.SHELL.sendJoinPlayerIgloo(com.clubpenguin.games.card.GameEngine.SHELL.idOfIglooRoomToJoin);
               com.clubpenguin.games.card.GameEngine.SHELL.setJoinGameFromIgloo(false,"");
            }
            com.clubpenguin.games.card.GameEngine.INTERFACE.showEndGameScreen(this.endOfGameStampObject,null,this.leave_room,true);
         }
         else
         {
            trace("FROM IGLOO STATUS " + joinedFromIgloo);
            if(joinedFromIgloo)
            {
               trace("Joined from igloo, send player to igloo room " + com.clubpenguin.games.card.GameEngine.SHELL.idOfIglooRoomToJoin);
               com.clubpenguin.games.card.GameEngine.SHELL.sendJoinPlayerIgloo(com.clubpenguin.games.card.GameEngine.SHELL.idOfIglooRoomToJoin);
               com.clubpenguin.games.card.GameEngine.SHELL.setJoinGameFromIgloo(false,"");
            }
            else
            {
               trace("ELSE CALLED SHELL.sendJoinRoom leave_room:" + this.leave_room);
               com.clubpenguin.games.card.GameEngine.SHELL.sendJoinRoom(this.leave_room,0,0);
            }
         }
      }
      else
      {
         trace("ELSE. send a leave game message to request the stamp object");
         this.stampInfoAbort = _global.setTimeout(com.clubpenguin.util.Delegate.create(this,this.abortStampInfoRequest),1000);
         this.clientProxy.sendLeaveGameMessage();
      }
      this.leaveGameCalled = true;
      this.dLearningManager.quitGame();
   }
   function abortStampInfoRequest()
   {
      // Fallback used when the server does not return stamp information before the timeout.
      trace("aborting stamp info request");
      this.endOfGameStampObject = new Object();
      this.endOfGameStampObject.stampIds = new Array();
      this.leaveGame();
   }
   function isPlayerPresent(nickname)
   {
      // Checks whether a nickname is already represented in the current player list.
      var playerIndex = 0;
      while(playerIndex < this.playerList.length)
      {
         if(this.playerList[playerIndex].nickname == nickname)
         {
            this.log(nickname + " is already presented...");
            return true;
         }
         playerIndex = playerIndex + 1;
      }
      return false;
   }
   function updatePlayerName()
   {
      // Updates the name labels for occupied seats, localizing Sensei's name.
      var seatId = 0;
      var displayName;
      while(seatId < this.seatMap.length)
      {
         displayName = this.seatMap[seatId].nickname.toUpperCase();
         if(this.seatMap[seatId].nickname.toUpperCase() == "SENSEI")
         {
            displayName = String(com.clubpenguin.util.LocaleText.getText("sensei_label")).toUpperCase();
         }
         com.clubpenguin.games.card.GameEngine.root_mc["tf_name" + seatId].text = displayName;
         seatId = seatId + 1;
      }
   }
   function updateMessage(msg)
   {
      com.clubpenguin.games.card.GameEngine.root_mc.tf_msg.text = msg;
   }
   function setHelpStatus(status)
   {
      this.bHelpOn = status;
   }
   function addItem(item_id)
   {
      // Adds an award item only if it is not already in the player's inventory.
      var inventoryItem = com.clubpenguin.games.card.GameEngine.SHELL.getInventoryObjectById(item_id);
      var inventory = com.clubpenguin.games.card.GameEngine.SHELL.getMyInventoryArray();
      if(!com.clubpenguin.games.card.GameEngine.SHELL.isItemInMyInventory(item_id))
      {
         inventory.push(inventoryItem);
      }
   }
   function showLoading(show)
   {
      // Controls visibility of the game's loading indicator.
      com.clubpenguin.games.card.GameEngine.root_mc.loading_mc._visible = !show ? false : true;
   }
   function log(msg)
   {
      com.clubpenguin.util.Debug.log(msg,this.myPlayer.nickname);
   }
   function debugGame()
   {
      // Logs the current player list, seat map, and local/opponent player references.
      this.log("##########################DEBUG GAME##########################");
      this.log("Player List:");
      var index = 0;
      while(index < this.playerList.length)
      {
         this.log("--->" + this.playerList[index]);
         index = index + 1;
      }
      this.log("Seat Map:");
      index = 0;
      while(index < this.seatMap.length)
      {
         this.log(index + "--->" + this.seatMap[index]);
         index = index + 1;
      }
      this.log("myPlayer: " + this.myPlayer);
      this.log("opponent: " + this.opponent);
      this.log("###############################################################");
   }
}
