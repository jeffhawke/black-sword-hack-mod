import {BSHActor} from './modules/documents/bsh_actor.js';
import BSHCombat from './modules/combat.js';
import {BSHConfiguration} from './modules/configuration.js';
import {CLASSIC_ORIGINS} from './modules/constants.js';
import CharacterData from './modules/data/character-data.js';
import CreatureData from './modules/data/creature-data.js';
import {CoinData,
        ConsumableData,
        CreatureActionData,
        DemonData,
        EquipmentData,
        GiftData,
        OriginData,
        SpellData,
        SpiritData,
        WeaponData} from './modules/data/item-data.js';
import {migrateIfNeeded} from './modules/migrations.js';
import {BSHItem} from './modules/documents/bsh_item.js';
import CharacterSheet from './modules/sheets/character-sheet.js';
import CoinSheet from './modules/sheets/coin-sheet.js';
import ConsumableSheet from './modules/sheets/consumable-sheet.js';
import CreatureActionSheet from './modules/sheets/creature-action-sheet.js';
import CreatureSheet from './modules/sheets/creature-sheet.js';
import EquipmentSheet from './modules/sheets/equipment-sheet.js';
import GiftSheet from './modules/sheets/gift-sheet.js';
import OriginSheet from './modules/sheets/origin-sheet.js';
import DemonSheet from './modules/sheets/demon-sheet.js';
import SpellSheet from './modules/sheets/spell-sheet.js';
import SpiritSheet from './modules/sheets/spirit-sheet.js';
import WeaponSheet from './modules/sheets/weapon-sheet.js';
import {toggleAttributeTestDisplay} from './modules/chat_messages.js';
import {getBackgrounds, getOrigins, isCustomOriginsActive} from './modules/origins.js';
import {capitalize, stringToKey, isThisActorMine, handleWeaponDamageRollDieEvent} from './modules/shared.js';
import {setTriswitchDisadvantage, setTriswitchAdvantage} from './modules/triswitch.js';

async function preloadHandlebarsTemplates() {
    const paths = ["systems/black-sword-hack-mod/templates/messages/attack-roll.hbs",
                   "systems/black-sword-hack-mod/templates/messages/damage.hbs",
                   "systems/black-sword-hack-mod/templates/messages/damage-roll.hbs",
                   "systems/black-sword-hack-mod/templates/messages/demon-failure.hbs",
                   "systems/black-sword-hack-mod/templates/messages/demon-success.hbs",
                   "systems/black-sword-hack-mod/templates/messages/die-roll.hbs",
                   "systems/black-sword-hack-mod/templates/messages/doomed.hbs",
                   "systems/black-sword-hack-mod/templates/messages/doom-roll.hbs",
                   "systems/black-sword-hack-mod/templates/messages/roll.hbs",
                   "systems/black-sword-hack-mod/templates/messages/spirit-failure.hbs",
                   "systems/black-sword-hack-mod/templates/messages/spirit-success.hbs",
                   "systems/black-sword-hack-mod/templates/messages/usage-die-roll.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-attribute-list-decorated.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-background-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-background-tab-body.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-backgrounds-classic.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-base-attributes-list.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-coin-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-consumable-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-demon-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-equipment-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-equipment-tab-body.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-fp-background-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-front-page-tab-body.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-gift-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-magic-tab-body.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-saga-tab-body.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-spell-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-spirit-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-story-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-tab-bodies.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-tab-labels.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cs-weapon-entry.hbs",
                   "systems/black-sword-hack-mod/templates/partials/cr-action-entry.hbs"];
    return(foundry.applications.handlebars.loadTemplates(paths))
}

Hooks.once("init", function() {
    console.log("Initializing the Black Sword Hack System.");

    CONFIG.Actor.documentClass  = BSHActor;
    CONFIG.Combat.documentClass = BSHCombat;
    CONFIG.configuration        = BSHConfiguration;
    CONFIG.Item.documentClass   = BSHItem;

    CONFIG.Actor.dataModels.character = CharacterData;
    CONFIG.Actor.dataModels.creature  = CreatureData;
    CONFIG.Item.dataModels.coin       = CoinData;
    CONFIG.Item.dataModels.consumable = ConsumableData;
    CONFIG.Item.dataModels.creature_action = CreatureActionData;
    CONFIG.Item.dataModels.demon      = DemonData;
    CONFIG.Item.dataModels.equipment  = EquipmentData;
    CONFIG.Item.dataModels.gift       = GiftData;
    CONFIG.Item.dataModels.origin     = OriginData;
    CONFIG.Item.dataModels.spell      = SpellData;
    CONFIG.Item.dataModels.spirit     = SpiritData;
    CONFIG.Item.dataModels.weapon     = WeaponData;

    game.settings.register("black-sword-hack-mod", "customOrigins", {config:  true,
                                                                 default: false,
                                                                 hint:    game.i18n.localize("bsh.settings.options.customOrigins.blurb"),
                                                                 name:    game.i18n.localize("bsh.settings.options.customOrigins.title"),
                                                                 scope:   "world",
                                                                 type:    Boolean});

    game.settings.register("black-sword-hack-mod", "customAddons", {config:  true,
                                                                 default: false,
                                                                 hint:    game.i18n.localize("bsh.settings.options.customAddons.blurb"),
                                                                 name:    game.i18n.localize("bsh.settings.options.customAddons.title"),
                                                                 scope:   "world",
                                                                 type:    Boolean});

    game.settings.register("black-sword-hack-mod", "migrationsVersion", {config:  false,
                                                                      default: 0,
                                                                      scope:   "world",
                                                                      type:    Number});

    game.keybindings.register("black-sword-hack-mod", "bsh-roll-modifier-adv", { 
        name: "Roll Modifier for advantage roll",
        onDown: (cntx) => {
            let csheets = document.getElementsByClassName("bsh-character-sheet");
            for (let i=0; i<csheets.length; i++) { 
                let actorId = csheets[i].dataset.id;
                // console.log(actorId); 
                if(isThisActorMine(actorId)) {
                    setTriswitchAdvantage(actorId);
                }
            }
        },
        editable: [ { key: "ShiftLeft"} ]
    }); 

    game.keybindings.register("black-sword-hack-mod", "bsh-roll-modifier-disadv", { 
        name: "Roll Modifier for disadvantage roll",
        onDown: (cntx) => {
            let csheets = document.getElementsByClassName("bsh-character-sheet");
            for (let i=0; i<csheets.length; i++) { 
                let actorId = csheets[i].dataset.id;
                // console.log(actorId); 
                if(isThisActorMine(actorId)) {
                    setTriswitchDisadvantage(actorId);
                }
            }
        },
        editable: [ { key: "ControlLeft"} ]
    }); 

    foundry.documents.collections.Items.unregisterSheet("core", foundry.appv1.sheets.ItemSheet);
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", CoinSheet, {types: ["coin"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", ConsumableSheet, {types: ["consumable"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", CreatureActionSheet, {types: ["creature_action"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", DemonSheet, {types: ["demon"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", EquipmentSheet, {types: ["equipment"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", GiftSheet, {types: ["gift"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", OriginSheet, {types: ["origin"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", SpellSheet, {types: ["spell"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", SpiritSheet, {types: ["spirit"]});
    foundry.documents.collections.Items.registerSheet("black-sword-hack-mod", WeaponSheet, {types: ["weapon"]});

    foundry.documents.collections.Actors.unregisterSheet("core", foundry.appv1.sheets.ActorSheet);
    foundry.documents.collections.Actors.registerSheet("black-sword-hack-mod", CharacterSheet, {makeDefault: true, types: ["character"]});
    foundry.documents.collections.Actors.registerSheet("black-sword-hack-mod", CreatureSheet, {makeDefault: true, types: ["creature"]});
    // foundry.documents.collections.Actors.registerSheet("bh2e", BH2eCreatureSheet, {makeDefault: true, types: ["creature"]});

    // Load templates.
    preloadHandlebarsTemplates();
    
    Handlebars.registerHelper("paddingForSingleDigitAttribute", (value) => {
        return ((value < 10) ? "padding-left: 7px" : "");
    });

    Handlebars.registerHelper("arrayIndexAdjuster", (index) => {
        return(`${index + 1}`);
    });

    Handlebars.registerHelper("backgroundSelect", function(offset, options) {
        let backgrounds = {"": ""};
        let labelKey    = `bsh.fields.labels.${offset}Background`;
        let context     = {field:    `../data.backgrounds.${offset}`,
                           labelKey: labelKey,
                           options:  backgrounds};

        for(var key in BSHConfiguration.backgroundList) {
            if(options.hash.fromOrigin) {
                if(BSHConfiguration.backgroundList[key].origin === this.actor.system.origin) {
                    backgrounds[key] = BSHConfiguration.backgroundList[key].name;
                }
            } else {
                backgrounds[key] = BSHConfiguration.backgroundList[key].name;
            }
        }        

        return(options.fn(context));
    });

    Handlebars.registerHelper("capitalize", function(text) {
        return(`${text.substring(0, 1).toUpperCase()}${text.substring(1)}`);
    });

    Handlebars.registerHelper("checkboxStateSelector", (setting) => {
        return(setting ? "checked" : "");
    });

    Handlebars.registerHelper("backgroundColourClassChooser", (value) => {
        return(value % 2 === 0 ? "bsh-background-grey" : "bsh-background-white");
    });

    Handlebars.registerHelper("originBackgroundSelect", (originId, originField, selectedKey) => {
        let origin   = getOrigins(originId).find((o) => stringToKey(o.name) === originId);
        let template = "<div>NO BACKGROUND OPTIONS AVAILABLE.</div>";

        if(origin) {
            let backgrounds = (origin.system ? origin.system.backgrounds : origin.backgrounds);
            let options     =  [`<option value=""></option>`];
            options = options.concat(getBackgrounds(originId).map((background) => {
                let selected = (background.key === selectedKey ? 'selected="selected"' : "");
                let suffix   = [];
                let name     = (background.localeKeys ? game.i18n.localize(background.localeKeys.label) : background.name);

                if(isCustomOriginsActive()) {
                    suffix.push(origin.name);
                } else {
                    suffix.push(game.i18n.localize(`bsh.origins.${origin.id}.name`));
                }

                if(background.unique) {
                    suffix.push(game.i18n.localize("bsh.fields.labels.unique"));
                }

                return(`<option ${selected}value="${background.key}">${name} (${suffix.join(', ')})</option>`);
            }));

            return(`<select class="bsh-input bsh-select bsh-background-select" name="system.backgrounds.${originField}">${options.join("")}</select>`);
        } else {
            console.error(`Unable to locate an origin with the id '${originId}'.`);
        }

        return(template);
    });

    Handlebars.registerHelper("nonOriginBackgroundSelect", (originId, originField, selectedKey) => {
        let origins  = getOrigins();
        let template = "<div>NO BACKGROUND OPTIONS AVAILABLE.</div>";

        if(origins.length > 0) {
            let keys        = origins.map((o) => stringToKey(o.name));
            let backgrounds = getBackgrounds(...keys);
            let options     = ['<option value=""></option>'];

            backgrounds.sort((lhs, rhs) => lhs.name.localeCompare(rhs.name)).map((background) => {
                let origin   = origins.find((o) => background.origin === o.id);
                let selected = (background.key === selectedKey ? 'selected="selected"' : '');
                let suffix   = [];
                let name     = (background.localeKeys ? game.i18n.localize(background.localeKeys.label) : background.name);

                if(isCustomOriginsActive()) {
                    suffix.push(origin.name);
                } else {
                    suffix.push(game.i18n.localize(`bsh.origins.${origin.id}.name`));
                }

                if(background.unique) {
                    suffix.push(game.i18n.localize("bsh.fields.labels.unique"));
                }
                options.push(`<option ${selected}value="${background.key}">${name} (${suffix.join(', ')})</option>`);
            });

            template = `<select class="bsh-input bsh-select" name="system.backgrounds.${originField}">${options.join("")}</select>`;
        } else {
            console.error(`Unable to locate an origin with the id '${originId}'.`);
        }

        return(template);
    });

    Handlebars.registerHelper("originSelect", (fieldName, selectedKey) => {
        let entries = getOrigins().map((origin) => {
            return({key: origin.key, id: origin.id, name: origin.name, selected: (stringToKey(origin.name) === selectedKey)});
        }).sort((lhs, rhs) => lhs.name.localeCompare(rhs.name));
        let options = entries.map((entry) => {
            let selected = (entry.selected ? 'selected="selected"' : '');
            let name     = (isCustomOriginsActive() ? entry.name : game.i18n.localize(`bsh.origins.${entry.id}.name`));
            return(`<option ${selected} value="${stringToKey(entry.name)}">${name}</option>`);
        });

        return(`<select class="bsh-input bsh-select" name="${fieldName}">${options.join("")}</select>`);
    });

    Handlebars.registerHelper("spellStateClass", function(state) {
        return(state === "unavailable" ? "bsh-disabled" : "");
    });

    Handlebars.registerHelper("spellState", function(state) {
        return(game.i18n.localize(`bsh.spells.states.${state}`));
    });

    Handlebars.registerHelper("selectAttributeOption", function(chosen) {
        let selected = (chosen === this.key ? " selected" : " ");
        return(`<option${selected} value="${this.key}">${game.i18n.localize(this.value)}</option>`);
    });

    Handlebars.registerHelper("selectGiftOption", function(chosen) {
        let selected = (chosen === this.key ? " selected" : " ");
        return(`<option${selected} value="${this.key}">${game.i18n.localize(this.name)}</option>`);
    });

    Handlebars.registerHelper("summoningState", function(state) {
        return(game.i18n.localize(`bsh.summoning.states.${state}`));
    });

    Handlebars.registerHelper("tabLabelSelectionClass", function(name) {
        return(this.tabSelected === name ? "bsh-tab-selected" : "");
    });

    Handlebars.registerHelper("tabBodySelectionClass", function(name) {
        return(this.tabSelected === name ? "": "bsh-tab-hidden");
    });

    Handlebars.registerHelper("usageDie", function(die) {
        let text = (die.current !== "" && die.current !== "^" ? die.current : die.maximum);

        if(text === "exhausted") {
            text = game.i18n.localize("bsh.dice.exhausted");
        }
        return(text);
    });

    Handlebars.registerHelper("weaponType", function(type) {
        if(type === "ranged") {
            return(game.i18n.localize("bsh.weapons.types.ranged"));
        } else if(type === "unarmed") {
            return(game.i18n.localize("bsh.weapons.types.unarmed"));
        } else {
            return(game.i18n.localize("bsh.weapons.types.melee"));
        };
    });
    
    Handlebars.registerHelper("isEquals", function(value1, value2) {
        // console.log(value1);
        // console.log(value2);
        // console.log(this.prefix.actor.system.level);
        if ((value1 !== null) && (value2 !== null)) {
            return value1 == value2;
        }
        return false;
    });

    // Hook functions.

    /**
     * This function is called every time a new chat message is added to the chat window
     * It is called immediately after the message has been rendered, thus it can be found in the document model
    */
    Hooks.on("renderChatMessageHTML", (message, speaker) => {
        setTimeout(() => {
            //if the chat column is hidden, a popup element with an identical chat message will appear for a few seconds.
            //Without using querySelectorAll, that temp message was the only one to get the click bindings
            let chatElements = document.querySelectorAll(`[data-message-id="${message.id}"]`);
            chatElements.forEach((elem) => { 
                let messageTitleNode = elem.querySelector(".bsh-roll-title");
                if(messageTitleNode) {
                    messageTitleNode.addEventListener("click", toggleAttributeTestDisplay);
                }
                let damageButtonNode = elem.querySelector(".bsh-damage-button");
                if (damageButtonNode) {
                    damageButtonNode.addEventListener("click", handleWeaponDamageRollDieEvent);
                }
            } );
        }, 250);
    });

});

Hooks.once("ready", function() {
    setTimeout(migrateIfNeeded, 500);
});
