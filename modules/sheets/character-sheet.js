import {randomizeCharacter} from '../characters.js';
import {CLASSIC_ORIGINS} from '../constants.js';
import {initializeCollapsibles} from '../collapsible.js';
import {logDefendRoll,
        logDoomDieRoll,
        logInitiativeRoll,
        logPerceptionRoll} from '../chat_messages.js';
import {resetDarkPact,
        summonDemon,
        summonSpirit} from '../darkpacts.js';
import {rollDoom} from '../doom.js';
import {getCharacterBackgrounds,
        getCustomOrigins} from '../origins.js';
import {takeLongRest,
        takeShortRest} from '../rests.js';
import {calculateCharacterData,
        cleanseUnlistedActorItems,
        decrementCoinAmount,
        decrementItemQuantity,
        getActorById,
        getOwnedItemById,
        deleteOwnedItem,
        handleRollAttributeDieEvent,
        handleRollDieEvent,
        handleGenericDamageRollDieEvent,
        handleRollUsageDieEvent,
        handleWeaponRollEvent,
        incrementCoinAmount,
        incrementItemQuantity,
        onInfoIconClicked,
        resetItemUsageDie,
        showAttributeRollModal,
        stringToKey} from '../shared.js';
import { isTriswitchAtDisadvantage, isTriswitchAtAdvantage, setTriswitchState, TSCENTER, TSLEFT, TSRIGHT } from '../triswitch.js';
import {castSpell,
        resetSpellState,
        resetSpellStatesForActor} from '../spells.js';

export default class CharacterSheet extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2) {
    static DEFAULT_OPTIONS = {
        classes:  ["app", "window-app", "sheet", "bsh", "bsh-sheet", "bsh-character"],
        form:     {closeOnSubmit: false,
                   submitOnChange: true},
        position: {width: 800, height: 920},
        tag:      "form",
        window:   {resizable: true}
    };

    static PARTS = {
        main: {template: "systems/black-sword-hack-mod/templates/sheets/character-sheet-decorated.html"}
    };

    /** @override */
    async _prepareContext(options) {
        await cleanseUnlistedActorItems(this.actor);

        const context = await super._prepareContext(options);
        const actor   = this.actor;
        const data    = actor.system;

        context.actor         = actor;
        context.object        = actor;
        context.data          = data;
        context.system        = data;
        context.items         = actor.items.contents;
        context.flags         = actor.flags;
        context.cssClass      = "bsh bsh-sheet bsh-character bsh-character-sheet";
        context.customOrigins = game.settings.get("black-sword-hack-mod", "customOrigins");
        context.customAddons  = game.settings.get("black-sword-hack-mod", "customAddons");

        if(!this._activeTab) {
            this._activeTab = "front-page";
        }
        context.tabSelected = this._activeTab;

        Object.keys(data.stories).forEach((key) => data.stories[key].configuration = CONFIG.configuration);

        if(actor.type === "character") {
            this._prepareCharacterData(context);
        }

        context.backgrounds.forEach((background) => {
            let isClassic = background.isClassic ?? !!background.localeKeys;

            background.label           = (isClassic ? game.i18n.localize(background.localeKeys.label) : background.name);
            background.descriptionText = (isClassic ? game.i18n.localize(background.localeKeys.description) : background.description);
            background.originLabel     = (isClassic ? game.i18n.localize(`bsh.origins.${background.origin}.name`)
                                                      : (background.originName ? background.originName : background.origin));
        });

        return(context);
    }

    /** @override */
    _attachPartListeners(partId, htmlElement, options) {
        super._attachPartListeners(partId, htmlElement, options);

        const bind = (selector, handler) => {
            htmlElement.querySelectorAll(selector).forEach((element) => element.addEventListener("click", handler));
        };

        bind(".bsh-tab-label", this._onTabLabelClicked.bind(this));
        bind(".bsh-attribute-roll-icon", this._onAttributeRollClicked.bind(this));
        bind(".bsh-background-select", this._onBackgroundSelected.bind(this));
        bind(".bsh-dice-roll-icon", this._onDieRollClicked.bind(this));
        bind(".bsh-damage-dice-roll-icon", this._onDamageDieRollClicked.bind(this));
        bind(".bsh-usage-die-roll-icon", this._onUsageDieRollClicked.bind(this));
        bind(".bsh-attack-roll-icon", this._onWeaponRollClicked.bind(this));
        bind(".bsh-delete-item-icon", this._onDeleteItemClicked.bind(this));
        bind(".bsh-decrease-quantity-icon", this._onDecreaseItemQuantityClicked.bind(this));
        bind(".bsh-increase-quantity-icon", this._onIncreaseItemQuantityClicked.bind(this));
        bind(".bsh-decrease-coin-amount-icon", this._onDecreaseCoinAmountClicked.bind(this));
        bind(".bsh-increase-coin-amount-icon", this._onIncreaseCoinAmountClicked.bind(this));
        bind(".bsh-reset-usage-die-icon", this._onResetUsageDieClicked.bind(this));
        bind(".bsh-info-icon", onInfoIconClicked);
        bind(".bsh-item-name", this._onItemNameClicked.bind(this));
        bind(".bsh-cast-spell-icon", this._onCastSpellClicked.bind(this));
        bind(".bsh-reset-spell-state-icon", this._onResetSpellStateClicked.bind(this));
        bind(".bsh-reset-all-spells-icon", this._onResetAllSpellStatesClicked.bind(this));
        bind(".bsh-doom-roll-icon", this._onRollDoomDieClicked.bind(this));
        bind(".bsh-reset-dark-pact-icon", this._onResetDarkPactClicked.bind(this));
        bind(".bsh-summon-demon-icon", this._onSummonDemonClicked.bind(this));
        bind(".bsh-summon-spirit-icon", this._onSummonSpiritClicked.bind(this));
        bind(".bsh-random-character-generator-button", this._onRandomizeMyCharacterClicked.bind(this));
        bind(".bsh-rest-icon", this._onTakeRestClicked.bind(this));
        bind(".bsh-triswitch-segment", this._onChangeTriswitchState.bind(this));
        bind(".bsh-language-text", this._onLanguageTextClicked.bind(this));
        bind(".bsh-edit-language-icon", this._onLanguageTextClicked.bind(this));
        bind(".bsh-delete-language-icon", this._onDeleteLanguageClicked.bind(this));
        bind(".bsh-add-language-button", this._onAddLanguageClicked.bind(this));
        bind(".bsh-drive-text", this._onDriveTextClicked.bind(this));
        bind(".bsh-edit-drive-icon", this._onDriveTextClicked.bind(this));
        bind(".bsh-delete-drive-icon", this._onDeleteDriveClicked.bind(this));
        bind(".bsh-add-drive-button", this._onAddDriveClicked.bind(this));

        initializeCollapsibles(htmlElement);
    }
    
    _onBackgroundSelected(event) {
        if(event.currentTarget.value !== "") {
            let actor = game.actors.get(this.actor.id);
            if(actor) {
                calculateCharacterData(actor, CONFIG.configuration);
            } else {
                console.error("Cannot find given actor");
            }
        }
    }

    _getCustomOrigins() {
        let origins = {};

        getCustomOrigins().forEach((origin) => {
            let key = stringToKey(origin.name);

            origins[key] = {backgrounds: [].concat(origin.system.backgrounds), id: key, name: origin.name};
        });

        return(origins);
    }

    _onAttributeRollClicked(event) {
        handleRollAttributeDieEvent(event);
    }

    _onCastSpellClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        let spellId = element.dataset.spell;
        if(spellId) {
            /* 
             * casting a spell has not an advantage or disadvantage modifier with the keys
             * instead the spell will be cast at a disadvantage if it's already been casted at least once in the day
             */
            castSpell(spellId);
        } else {
            console.error("Spell casting requested but requesting element does not have a spell attribute.");
        }
        return(false);
    }

    _onDecreaseItemQuantityClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.item) {
            decrementItemQuantity(element.dataset.item);
        } else {
            console.error("Decrease of item quantity requested but requesting element has no item attribute.");
        }
        return(false);
    }

    _onDecreaseCoinAmountClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.item) {
            decrementCoinAmount(element.dataset.item);
        } else {
            console.error("Decrease of coin amount requested but requesting element has no item attribute.");
        }
        return(false);
    }

    _onIncreaseCoinAmountClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.item) {
            incrementCoinAmount(element.dataset.item);
        } else {
            console.error("Increase of coin amount requested but requesting element has no item attribute.");
        }
        return(false);
    }

    _onDeleteItemClicked(event) {
        let element = event.currentTarget;

        if(element.dataset.item) {
            deleteOwnedItem(element.dataset.item);
        } else {
            console.error("Delete item requested but requesting element has no item attribute.")
        }

        return(false);
    }

    _onRandomizeMyCharacterClicked(event) {
        let element = event.currentTarget;
        let actor   = game.actors.find((a) => a.id === element.dataset.id);

        event.preventDefault();
        if(actor) {
            randomizeCharacter(actor);
        }
    }

    _onLanguageTextClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        let textElement = element.classList.contains("bsh-language-text")
                              ? element
                              : element.closest(".bsh-language-entry")?.querySelector(".bsh-language-text");
        if(textElement) {
            this._beginLanguageEdit(textElement);
        }
        return(false);
    }

    _beginLanguageEdit(textElement) {
        if(!textElement || textElement.tagName.toLowerCase() === "input") {
            return;
        }

        let index = Number(textElement.dataset.index);
        let input = this._createTextInput("bsh-language-input", textElement.textContent);
        textElement.replaceWith(input);
        input.focus();
        input.select();

        let finished = false;
        let finish = async (save) => {
            if(finished) {
                return;
            }
            finished = true;

            if(!save) {
                await this.render();
                return;
            }

            let languages = [...this.actor.system.languages];
            let value     = input.value.trim();
            if(languages[index] === value) {
                await this.render();
                return;
            }
            if(value === "") {
                languages.splice(index, 1);
            } else {
                languages[index] = value;
            }

            await this.actor.update({"system.languages": languages});
        };

        this._bindTextInputEvents(input, finish);
    }

    async _onAddLanguageClicked(event) {
        event.preventDefault();
        this._beginNewLanguageEdit();
        return(false);
    }

    _beginNewLanguageEdit() {
        let entries   = this.element.querySelector(".bsh-language-entries");
        let addButton = entries?.querySelector(".bsh-add-language-button");
        if(!entries || !addButton) {
            return;
        }

        let entry = document.createElement("div");
        entry.className = "bsh-language-entry bsh-entry-new";
        let input = this._createTextInput("bsh-language-input", "");
        entry.appendChild(input);
        entries.insertBefore(entry, addButton);
        input.focus();
        input.select();

        let finished = false;
        let finish = async (save) => {
            if(finished) {
                return;
            }
            finished = true;

            let value = input.value.trim();
            if(!save || value === "") {
                entry.remove();
                return;
            }

            let languages = [...this.actor.system.languages, value];
            await this.actor.update({"system.languages": languages});
        };

        this._bindTextInputEvents(input, finish);
    }

    async _onDeleteLanguageClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        let index     = Number(element.dataset.index);
        let languages = [...this.actor.system.languages];
        languages.splice(index, 1);
        await this.actor.update({"system.languages": languages});
        return(false);
    }

    _onDriveTextClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        let entry = element.closest(".bsh-drive-entry");
        if(entry) {
            this._beginDriveEdit(entry);
        }
        return(false);
    }

    _beginDriveEdit(entry) {
        if(!entry || entry.querySelector("input")) {
            return;
        }

        let textElement = entry.querySelector(".bsh-drive-text");
        if(!textElement) {
            return;
        }

        let index = Number(entry.dataset.index);
        let input = this._createTextInput("bsh-drive-input", textElement.textContent);
        textElement.replaceWith(input);
        input.focus();
        input.select();

        let finished = false;
        let finish = async (save) => {
            if(finished) {
                return;
            }
            finished = true;

            if(!save) {
                await this.render();
                return;
            }

            let drives = [...this.actor.system.drives];
            let value  = input.value.trim();
            if(drives[index] === value) {
                await this.render();
                return;
            }
            if(value === "") {
                drives.splice(index, 1);
            } else {
                drives[index] = value;
            }

            await this.actor.update({"system.drives": drives});
        };

        this._bindTextInputEvents(input, finish);
    }

    async _onAddDriveClicked(event) {
        event.preventDefault();
        this._beginNewDriveEdit();
        return(false);
    }

    _beginNewDriveEdit() {
        let entries   = this.element.querySelector(".bsh-drive-entries");
        let addButton = entries?.querySelector(".bsh-add-drive-button");
        if(!entries || !addButton) {
            return;
        }

        let entry = document.createElement("div");
        entry.className = "bsh-drive-entry bsh-entry-new";
        let input = this._createTextInput("bsh-drive-input", "");
        entry.appendChild(input);
        entries.insertBefore(entry, addButton);
        input.focus();
        input.select();

        let finished = false;
        let finish = async (save) => {
            if(finished) {
                return;
            }
            finished = true;

            let value = input.value.trim();
            if(!save || value === "") {
                entry.remove();
                return;
            }

            let drives = [...this.actor.system.drives, value];
            await this.actor.update({"system.drives": drives});
        };

        this._bindTextInputEvents(input, finish);
    }

    async _onDeleteDriveClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        let index  = Number(element.dataset.index);
        let drives = [...this.actor.system.drives];
        drives.splice(index, 1);
        await this.actor.update({"system.drives": drives});
        return(false);
    }

    _createTextInput(className, value) {
        let input = document.createElement("input");

        input.type      = "text";
        input.className = className;
        input.value     = value;
        return(input);
    }

    _bindTextInputEvents(input, finish) {
        input.addEventListener("blur", () => finish(true));
        input.addEventListener("keydown", (keyEvent) => {
            if(keyEvent.key === "Enter") {
                keyEvent.preventDefault();
                finish(true);
            } else if(keyEvent.key === "Escape") {
                keyEvent.preventDefault();
                finish(false);
            }
        });
    }

    _onResetDarkPactClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.actor && element.dataset.type) {
            resetDarkPact(element.dataset.actor, element.dataset.type);
        } else {
            console.error("Reset of dark pact requested but requesting element does not have an actor and/or type attribute.");
        }
        return(false);
    }

    _onResetSpellStateClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.spell) {
            resetSpellState(element.dataset.spell);
        } else {
            console.error("Spell state reset requested but requesting element does not have a spell attribute.");
        }
        return(false);
    }

    _onResetAllSpellStatesClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.actor) {
            resetSpellStatesForActor(element.dataset.actor);
        } else {
            console.error("Reset of all spell states requested but requesting element does not have an actor attribute.");
        }
        return(false);
    }

    _onSummonDemonClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        let demonId = element.dataset.demon;
        if(demonId) {
            
            let demon = getOwnedItemById(demonId);
            let actor = demon.parent;
            
            let rollType = "standard";

            let isWithDisadvantage = isTriswitchAtDisadvantage(actor.id);
            let isWithAdvantage = isTriswitchAtAdvantage(actor.id);
            if(event.shiftKey) {
                isWithAdvantage = true;
                isWithDisadvantage = false;
            } else if(event.ctrlKey) {
                isWithAdvantage = false;
                isWithDisadvantage = true;
            }     

            if(isWithAdvantage) {
                rollType = "advantage";
            } else if(isWithDisadvantage) {
                rollType = "disadvantage";
            }
            summonDemon(demon, rollType);
        } else {
            console.error("Summoning of a demon was requested but requesting element does not have an demon attribute.");
        }
        return(false);
    }

    _onSummonSpiritClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        let spiritId = element.dataset.spirit;
        if(spiritId) {
            let spirit = getOwnedItemById(spiritId);
            let actor = spirit.parent;
            
            let rollType = "standard";
            
            let isWithDisadvantage = isTriswitchAtDisadvantage(actor.id);
            let isWithAdvantage = isTriswitchAtAdvantage(actor.id);
            if(event.shiftKey) {
                isWithAdvantage = true;
                isWithDisadvantage = false;
            } else if(event.ctrlKey) {
                isWithAdvantage = false;
                isWithDisadvantage = true;
            }  

            if(isWithAdvantage) {
                rollType = "advantage";
            } else if(isWithDisadvantage) {
                rollType = "disadvantage";
            }
            summonSpirit(spirit, rollType);
        } else {
            console.error("Summoning of a spirit was requested but requesting element does not have an spirit attribute.");
        }
        return(false);
    }

    _onDieRollClicked(event) {
        handleRollDieEvent(event);
    }

    _onDamageDieRollClicked(event) {
        handleGenericDamageRollDieEvent(event);
    }

    _onIncreaseItemQuantityClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.item) {
            incrementItemQuantity(element.dataset.item);
        } else {
            console.error("Increase of item quantity requested but requesting element has no item attribute.");
        }
        return(false);
    }

    _onItemNameClicked(event) {
        let element = event.currentTarget;
        event.preventDefault();
        if(element.dataset.item) {
            let item = getOwnedItemById(element.dataset.item);
            if(item && !item.sheet.rendered) {
                item.sheet.render(true);
            }
        }
        return(false);
    }

    _onResetUsageDieClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.item) {
            resetItemUsageDie(element.dataset.item);
        } else {
            console.error("Reset of item usage die requested but requesting element has no item attribute.");
        }
        return(false);
    }

    _onRollDoomDieClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.actor) {
            let actor = getActorById(element.dataset.actor);

            if(actor) {
                logDoomDieRoll(actor, event.shiftKey, event.ctrlKey)
            } else {
                console.error(`Unable to find an actor with the id '${element.dataset.actor}'.`);
            }
        } else {
            console.error("Roll of the doom die requested but requesting element has no actor id.");
        }

        return(false);
    }

    _onTabLabelClicked(event) {
        let element = event.currentTarget;

        event.preventDefault();
        if(element.dataset.tab !== undefined && element.dataset.actor !== undefined) {
            let actor = getActorById(element.dataset.actor);

            if(!actor) {
                console.error(`Failed to locate an actor with an id of ${element.dataset.actor}.`);
                return(false);
            }

            this._activeTab = element.dataset.tab;
            this.selectTabLabel(element.dataset.tab, actor);
            this.showTabBody(element.dataset.tab, actor);
        }
        return(false);
    }

    _onTakeRestClicked(event) {
        let element = event.currentTarget;

        if(element.dataset.actor) {
            if(element.dataset.type) {
                let actor = getActorById(element.dataset.actor);

                if(actor) {
                    if(element.dataset.type === "long") {
                        takeLongRest(actor);
                    } else if(element.dataset.type === "short") {
                        takeShortRest(actor);
                    } else {
                        console.error(`Unrecognised type '${element.dataset.type}' specified for rest.`);
                    }
                } else {
                    console.error(`Unable to locate an actor with the id ${element.dataset.actor}.`);
                }
            } else {
                console.error("Rest requested but requesting element has no rest type data attribute.");
            }
        } else {
            console.error("Rest requested but requesting element has no actor data attribute.");
        }
    }

    /**
     * Change the overall state of the triswitch control depending on which segment of the control the click happened.
     * This is the only method that should use setTriswitchState and the position variables
     * since in this particular case it's not about advantage or disadvantage, but truly about position and clicks.
     */
    _onChangeTriswitchState(event) {
        let element = event.currentTarget;
        let parent = element.parentElement;
        console.log("[_onChangeTriswitchState]");
        if (parent) {
            let actorId = parent.dataset.actor;
        
            let newState = "";
            if (element.classList.contains("bsh-triswitch-left-segment")) {
                newState = TSLEFT;
            } 
            if (element.classList.contains("bsh-triswitch-right-segment")) {
                newState = TSRIGHT;
            } 
            if (element.classList.contains("bsh-triswitch-center-segment")) {
                newState = TSCENTER;
            } 
            if (newState != "") {
                setTriswitchState(actorId, newState);
            }
        }
    }

    _onUsageDieRollClicked(event) {
        return(handleRollUsageDieEvent(event));
    }

    _onWeaponRollClicked(event) {
        return(handleWeaponRollEvent(event));
    }

    _prepareCharacterData(context) {
        context.configuration                = CONFIG.configuration;
        context.configuration.classicOrigins = foundry.utils.mergeObject({}, CLASSIC_ORIGINS);
        context.configuration.customOrigins  = this._getCustomOrigins();
        calculateCharacterData(context, CONFIG.configuration);

        context.backgrounds = getCharacterBackgrounds(this.actor);
        context.coins       = context.items.filter((item) => item.type === "coin").sort((lhs, rhs) => lhs.system.priority - rhs.system.priority);
        context.consumables = context.items.filter((item) => item.type === "consumable");
        context.demons      = context.items.filter((item) => item.type === "demon");
        context.equipment   = context.items.filter((item) => item.type === "equipment");
        context.gifts       = context.items.filter((item) => item.type === "gift");
        context.spells      = context.items.filter((item) => item.type === "spell");
        context.spirits     = context.items.filter((item) => item.type === "spirit");
        context.weapons     = context.items.filter((item) => item.type === "weapon");
        context.hasDemons   = (context.demons.length > 0);
        context.hasSpells   = (context.spells.length > 0);
        context.hasSpirits  = (context.spirits.length > 0);
    }

    selectTabLabel(tabName, actor) {
        let rootElement = this.element;

        if(!rootElement) {
            console.error(`Failed to locate the character sheet for actor id '${actor._id}'.`);
            return;
        }

        let tabLabels = rootElement.getElementsByClassName("bsh-tab-label");

        for(let i = 0; i < tabLabels.length; i++) {
            if(tabLabels[i].dataset.tab === tabName) {
                tabLabels[i].classList.add("bsh-tab-selected");
            } else {
                tabLabels[i].classList.remove("bsh-tab-selected");
            }
        }
    }

    showTabBody(tabName, actor) {
        let rootElement = this.element;

        if(!rootElement) {
            console.error(`Failed to locate the character sheet for actor id '${actor._id}'.`);
            return;
        }

        let tabBodies = rootElement.getElementsByClassName("bsh-tab-body");

        for(let i = 0; i < tabBodies.length; i++) {
            tabBodies[i].classList.add("bsh-tab-hidden");
        }

        let selectedTab = rootElement.getElementsByClassName(`bsh-${tabName}-tab`)[0];

        if(selectedTab) {
            selectedTab.classList.remove("bsh-tab-hidden");
        }
    }
}
