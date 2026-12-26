import {BSHConfiguration} from './configuration.js';
import AttributeTestDialog from './attribute_test_dialog.js';
import {logAttackRoll, logAttributeTest, logDieRoll, logItemUsageDieRoll, logDamageRoll, logGenericDamageRoll} from './chat_messages.js';
import {isTriswitchAtDisadvantage, isTriswitchAtAdvantage} from './triswitch.js';

/**
 * Retrieves an actor from the game list of actors based on its unique
 * identifier.
 */
export function getActorById(actorId) {
    return(game.actors.find((a) => a.id === actorId));
}

/**
 * Fetches an unowned item by its id. Returns undefined if the item cannot
 * not found.
 */
export function getItemById(itemId) {
    return(game.items.find((a) => a.id === itemId));
}

/**
 * Check is a particular actor is owned by the user
 */
export function isThisActorMine(actorId) {
    let a = getActorById(actorId);
    if(a) {
        return a.ownership[game.userId] == foundry.CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
    } 
    return false;
}

/**
 * Retrieve only the actors the user is full owner.
 */
export function getMyActors() {
    return( game.actors.filter( (a) => a.ownership[game.userId] == foundry.CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER ) );
}

/**
 * Fetches the owned item by its identifier. Returns undefined if the item
 * cannot be found.
 */
export function getOwnedItemById(itemId) {
    let item = undefined;

    game.actors.find((actor) => {
        item = actor.items.find((item) => item.id === itemId);
        return(item ? true : false);
    });
    return(item);
}

/**
 * Deletes an item owned by a system actor based on the item id.
 */
export function deleteOwnedItem(itemId) {
    let item = getOwnedItemById(itemId);

    if(item && item.actor) {
        item.actor.deleteEmbeddedDocuments("Item", [itemId]);
    } else {
        console.error(`Delete of item id ${itemId} requested but unable to locate the actual item or its owner.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.items.owned.notFound"));
    }
}

/**
 * Calculates a set of dynamic data values related to a character.
 */
export function calculateCharacterData(context, configuration) {
    if(context.actor) {
        context = context.actor.system;
    } else {
        context = context.system;
    }

    context.level            = calculateLevel(context, configuration);
    context.calculated       = calculateAttributeValues(context, configuration);
    context.maximumHitPoints = calculateMaximumHitPoints(context, context.level);
}

/**
 * Returns the backgrounds defined on a custom origin item. They are stored as
 * an array of JSON strings in the origin's data.
 */
function getOriginBackgrounds(origin) {
    let backgrounds = (origin.system ? origin.system.backgrounds : origin.backgrounds) || [];

    return(backgrounds.map((background) => {
        try {
            return(JSON.parse(background));
        } catch(error) {
            console.error(`Unable to parse the background '${background}' of the origin '${origin.name}'.`);
            return(null);
        }
    }).filter((background) => background !== null));
}

/**
 * Normalises a background into the shape used by the calculation: one numeric
 * modifier for each attribute. Classic backgrounds store their modifiers as
 * numbers in 'attributes', custom backgrounds store them as strings in 'stats'
 * (e.g. "+1").
 */
function normaliseBackground(background) {
    let attributes = {};

    ["charisma", "constitution", "dexterity", "intelligence", "strength", "wisdom"].forEach((attribute) => {
        let value = 0;

        if(background.attributes && background.attributes[attribute] !== undefined) {
            value = parseInt(background.attributes[attribute], 10);
        } else if(background.stats && background.stats[attribute] !== undefined) {
            value = parseInt(`${background.stats[attribute]}`.trim().replace("+", ""), 10);
        }

        attributes[attribute] = (isNaN(value) ? 0 : value);
    });

    return({attributes:  attributes,
            description: background.description,
            key:         background.key,
            name:        background.name,
            origin:      background.origin,
            unique:      background.unique});
}

/**
 * Looks for a background key in the custom origin items of the world. A custom
 * background key carries the id of its origin item as a prefix, followed by a
 * "#" and the key of the background itself ("<originId>#<originId>-<name>").
 */
function findCustomBackground(key) {
    let origins = game.items.filter((item) => item.type === "origin");
    let parts   = key.split("#");
    let suffix  = parts[parts.length - 1];
    let all     = [];

    origins.forEach((origin) => all.push(...getOriginBackgrounds(origin)));

    let background = all.find((entry) => entry.key === key);

    if(!background) {
        let scoped = all;

        if(parts.length > 1) {
            let origin = origins.find((item) => item.id === parts[0]);

            if(origin) {
                scoped = getOriginBackgrounds(origin);
            }
        }

        // References written before the "<originId>#" key migration only share
        // the part after the last "#" with the stored key.
        background = scoped.find((entry) => `${entry.key}`.split("#").pop() === suffix);
    }

    return(background);
}

/**
 * Resolves a background reference stored on a character into its definition,
 * whether the background belongs to a classic origin or to a custom one. Both
 * sources are always tried, because the reference itself identifies where the
 * background comes from.
 */
export function getBackgroundData(reference, configuration) {
    let key = `${(reference && reference.key !== undefined ? reference.key : reference)}`.trim();

    if(key === "" || key === "undefined" || key === "null") {
        return(undefined);
    }

    let background = findCustomBackground(key);

    if(!background && configuration && configuration.backgroundList) {
        background = configuration.backgroundList[key.split("#").pop()];
    }

    if(!background) {
        console.warn(`Unable to find a background matching the key '${key}'.`);
        return(undefined);
    }

    return(normaliseBackground(background));
}

/**
 * This function calculates the final values for the characters attribute
 * values.
 */
export function calculateAttributeValues(data, configuration) {
    let calculated      = {constitution: data.attributes.constitution,
                           charisma:     data.attributes.charisma,
                           dexterity:    data.attributes.dexterity,
                           intelligence: data.attributes.intelligence,
                           wisdom:       data.attributes.wisdom,
                           strength:     data.attributes.strength};
    let backgrounds = [data.backgrounds.first,
                       data.backgrounds.second,
                       data.backgrounds.third].map((reference) => getBackgroundData(reference, configuration))
                                               .filter((background) => background);

    backgrounds.forEach((e) => {
        for(let attribute in e.attributes) {
            calculated[attribute] += e.attributes[attribute];
        }
    });

    Object.keys(data.stories).forEach((key) => {
        let story = data.stories[key];
        if(story.title && story.title.trim() !== "") {
            if(story.improvements && story.improvements.attributes && story.improvements.attributes.granted) {
                let attribute = story.improvements.attributes.first.choice;

                if(attribute in calculated) {
                    calculated[attribute] += 1;
                }

                if(story.improvements.attributes.second) {
                    attribute = story.improvements.attributes.second.choice;
                    if(attribute in calculated) {
                        calculated[attribute] += 1;
                    }
                }
            }
        }
    });

    Object.keys(calculated).forEach((key) => {
        if(calculated[key] > 18) {
            calculated[key] = 18;
        }
    });

    return(calculated);
}

/**
 * Calculates a characters maximum hit points based on their constitution value
 * and level.
 */
export function calculateMaximumHitPoints(context, level) {
    let total = context.calculated.constitution;

    if(level < 10) {
        total += (level - 1);
    } else {
        total += 9;
    }

    return(total);
}

/**
 * Calculates a characters level based on the number of stories they have
 * recorded against them.
 */
export function calculateLevel(data, configuration) {
    let totalStories = 0;
    if(data) {
        let stories = data.stories;
        Object.keys(stories).sort().forEach((index) => {
            //safety check for importing actors from versions v1.3.5, which had a wrong requiredForNextLevel
            if(stories[index].requiredForNextLevel != stories[index].level) {
                stories[index].requiredForNextLevel = stories[index].level;
            }
            if(stories[index].sessions && stories[index].sessions >= stories[index].requiredForNextLevel) {
                stories[index].title = "level achieved";
                totalStories++;
            } else {
                stories[index].title = ""
            }
        });
    } else {
        console.error("No actor data here, something is very wrong");
    }
    return(totalStories + 1);
}

/**
 * A convenience function for moving a die down along the usage die path.
 */
export function downgradeDie(die) {
    let newDie = null;

    switch(die) {
        case "d4":
            newDie = "exhausted";
            break;
        case "d6":
            newDie = "d4";
            break;
        case "d8":
            newDie = "d6";
            break;
        case "d10":
            newDie = "d8";
            break;
        case "d12":
            newDie = "d10";
            break;
        case "d20":
            newDie = "d12";
            break;
    }
    return(newDie);
}

/**
 * Generates a string containing the formula for a single die based on the set
 * of options passed in. Recognised options include dieType, which defaults to
 * d20 if not set, and kind which should be one of 'standard', 'advantage' or
 * 'disadvantage' to generate a formula of the appropriate type ('standard' will
 * be assumed if kind if not explicitly set).
 */
export function generateDieRollFormula(options={}) {
    let formula = null;
    let dieType = (options.dieType ? options.dieType : "d20");
    let kind    = (options.kind ? options.kind : "standard");
    let adjustment = (options.adjustment || 0);

    switch(dieType) {
        case "one":
            formula = "1";
            break;
        case "d4":
        case "d6":
        case "d8":
        case "d10":
        case "d12":
        case "d20":
            formula = `${dieType}`;
            break;
    }

    if(kind === "advantage") {
        if(formula !== "1") {
          formula = `2${formula}kl`;
        } else {
          formula = "2";
        }
    } else if(kind === "disadvantage") {
        if(formula !== "1") {
          formula = `2${formula}kh`;
        }
    } else {
        if(formula !== "1") {
          formula = `1${formula}`;
        }
    }
    
    if(adjustment < 0) {
        formula = `${formula}${adjustment}`; //the minus is already in the value
    } else if(adjustment > 0) {
        formula = `${formula}+${adjustment}`; //the plus sign must be added
    }    

    return(formula);
}

/**
 * Generates a string containing a formula for a damage dice roll. Recognised
 * options include critical (accepts a true or false settings to indicate
 * whether the damage roll is for a critical hit or not) and doomed (which
 * indicates whether the character is currently doomed).
 */
export function generateDamageRollFormula(actor, weapon, options={}) {
    let formula = null;
    let dieType = null;

    if(weapon.system.type !== "unarmed") {
        dieType = actor.system.damageDice.armed;
    } else {
        dieType = actor.system.damageDice.unarmed;
    }

    formula = (options.doomed ? `2${dieType}kl` : `1${dieType}`);
    if(weapon.system.hands > 1) {
        if(options.doomed) {
            formula = `1${dieType}`;
        } else {
            formula = `2${dieType}kh`;
        }
    }

    if(options.critical) {
        formula = `${formula}+${dieType.replace("d", "")}`;
    }

    return(formula);
}

/**
 * This function provides functionality for rolling attribute tests including
 * with advantage/disadvantage (via the use of the shift or ctrl keys). This
 * function is expecting to be attached to a die icon that has attributes
 * that allow it to do its work.
 */
export async function handleRollAttributeDieEvent(event) {
    let element = event.currentTarget;

    event.preventDefault();
    if(element.dataset.actor) {
        let actor = getActorById(element.dataset.actor);
        
        if(!isThisActorMine(actor.id) && !game.user.isGM) {
            console.error(`Cannot roll a die for an actor not owned.`);
            ui.notifications.error(game.i18n.localize("bsh.errors.actors.notOwned"));
            return(false);
        }
        
        let isWithDisadvantage = isTriswitchAtDisadvantage(actor.id);
        let isWithAdvantage = isTriswitchAtAdvantage(actor.id);
        if(event.shiftKey) {
            isWithAdvantage = true;
            isWithDisadvantage = false;
        } else if(event.ctrlKey) {
            isWithAdvantage = false;
            isWithDisadvantage = true;
        } 
                
        if(actor) {
            if(event.altKey) {
                let attribute = element.dataset.attribute;
                let rollType = "standard";
                let title     = game.i18n.localize(`bsh.rolls.tests.${attribute}.title`);

                if(isWithAdvantage) {
                    rollType = "advantage";
                } else if(isWithDisadvantage) {
                    rollType = "disadvantage";
                }

                showAttributeRollModal(actor, attribute, title, {rollType: rollType});
            } else {
                logAttributeTest(actor, element.dataset.attribute, isWithAdvantage, isWithDisadvantage);
            }
        } else {
            console.error(`Unable to locate an actor with the id ${element.dataset.actor} for attribute die roll.`);
            ui.notifications.error(game.i18n.localize("bsh.errors.actors.notFound"));
        }
    } else {
        console.error("Attribute die roll requested but requesting element has no actor id value.");
        ui.notifications.error(game.i18n.localize("bsh.errors.attributes.missing"));
    }
    return(false);
}

/**
 * This function provides functionality for rolling a single die including
 * with advantage/disadvantage (via the use of the shift or ctrl keys). This
 * function is expecting to be attached to a die icon that has attributes
 * that allow it to do its work.
 */
export async function handleRollDieEvent(event) {
    let element = event.currentTarget;
    let actor   = game.actors.find((a) => a.id === element.dataset.id);
    let title   = game.i18n.localize(`bsh.fields.titles.dieRolls.${element.dataset.type}`)

    event.preventDefault();
    
    let isWithDisadvantage = isTriswitchAtDisadvantage(actor.id);
    let isWithAdvantage = isTriswitchAtAdvantage(actor.id);
    if(event.shiftKey) {
        isWithAdvantage = true;
        isWithDisadvantage = false;
    } else if(event.ctrlKey) {
        isWithAdvantage = false;
        isWithDisadvantage = true;
    }         
    
    logDieRoll(actor, element.dataset.die, title, isWithAdvantage, isWithDisadvantage);
    return(false);
}

/**
 * This function maps a generic damage roll (not linked to a specific weapon)
 * to the logging method made for weapons, logDamageRoll, instead of the generic logDieRoll.
 * It must handle advantage and disadvantage with keys and triswitch
 * while specific weapon damage roll do that by using the kind of weapon (two hands or one).
 */
export async function handleGenericDamageRollDieEvent(event) {
    let element = event.currentTarget;
    
    let actor   = game.actors.find((a) => a.id === element.dataset.id);
    let title   = game.i18n.localize(`bsh.fields.titles.dieRolls.${element.dataset.type}`)

    event.preventDefault();
    
    let isWithDisadvantage = isTriswitchAtDisadvantage(actor.id);
    let isWithAdvantage = isTriswitchAtAdvantage(actor.id);
    if(event.shiftKey) {
        isWithAdvantage = true;
        isWithDisadvantage = false;
    } else if(event.ctrlKey) {
        isWithAdvantage = false;
        isWithDisadvantage = true;
    }         
    
    logGenericDamageRoll(actor, element.dataset.die, title, isWithAdvantage, isWithDisadvantage);
    return(false);
}


export async function handleWeaponDamageRollDieEvent(event) {
    let element  = event.currentTarget;
    let rollData = element.dataset;

    if(rollData.formula && rollData.actor) {
        let actor = game.actors.find((a) => a.id === rollData.actor);
        let data  = {
                        doomed:   (rollData.doomed === "true"),
                        critical: (rollData.critical === "true"),
                        formula:  rollData.formula,
                        weapon:   rollData.name
                    };
        
        logDamageRoll(actor, data);
    } else {
        console.error("Damage roll requested but requesting element did not have a damage formula attribute.");
    }
    
    return(false);
}

export async function handleRollUsageDieEvent(event) {
    let element = event.currentTarget;

    if(element.dataset.actor) {
        return(handleActorUsageDieRollEvent(event));
    } else if(element.dataset.item) {
        return(handleItemUsageDieRollEvent(event));
    } else {
        console.error("Roll usage die event occurred by source element does not have an actor or item reference id.");
        ui.notifications.error(game.i18n.localize("bsh.errors.attributes.missing"));
    }
}

async function handleActorUsageDieRollEvent(event) {
    let element = event.currentTarget;
    let actor   = game.actors.find((a) => a.id === element.dataset.actor);

    event.preventDefault();
    if(actor) {
        if(element.dataset.die) {
            let usageDie = getObjectField(element.dataset.die, actor.system);

            if(usageDie) {
                if(usageDie !== "exhausted") {
                    let message = "";

                    rollEm(new Roll(`1${usageDie}`)).then(async (roll) => {
                        await roll.toMessage({speaker: ChatMessage.getSpeaker(), user: game.user.id});
                        if(roll.total < 3) {
                            let newDie = downgradeDie(usageDie);
                            let data   = setObjectField(element.dataset.die, newDie);

                            actor.update(data, {diff: true});
                            if(newDie !== "exhausted") {
                                message  = interpolate(game.i18n.localize("bsh.messages.usageDie.downgraded"), {die: newDie});
                            } else {
                                message = game.i18n.localize("bsh.messages.usageDie.exhausted");
                            }
                        } else {
                            message = game.i18n.localize("bsh.messages.usageDie.unchanged");
                        }
                        ChatMessage.create({content: message,
                                            speaker: ChatMessage.getSpeaker(),
                                            user:    game.user.id});
                    });
                } else {
                    console.warn(`Unable to roll usage die for actor id ${actor.id} as the particular usage die request is exhausted.`);
                    ui.notifications.error(game.i18n.localize("bsh.errors.usageDie.exhausted"));
                }
            } else {
                console.error(`Unable to locate the ${element.dataset.die} usage die setting for actor id ${actor.id}.`);
                ui.notifications.error(game.i18n.localize("bsh.errors.attributes.invalid"));
            }
        } else {
            console.error("Usage die roll requested but requesting element has no die path attribute.");
            ui.notifications.error(game.i18n.localize("bsh.errors.attributes.missing"));
        }
    } else {
        console.error(`Unable to locate an actor with the id ${element.dataset.actor}.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.actors.notFound"));
    }
    return(false);
}

async function handleItemUsageDieRollEvent(event) {
    let element = event.currentTarget;
    let item    = getOwnedItemById(element.dataset.item);
    let actorId = item.parent.id;

    event.preventDefault();

    let isWithDisadvantage = isTriswitchAtDisadvantage(actorId);
    let isWithAdvantage = isTriswitchAtAdvantage(actorId);
    if(event.shiftKey) {
        isWithAdvantage = true;
        isWithDisadvantage = false;
    } else if(event.ctrlKey) {
        isWithAdvantage = false;
        isWithDisadvantage = true;
    } 

    if(item) {
        if(element.dataset.die) {
            logItemUsageDieRoll(item, element.dataset.die, isWithAdvantage, isWithDisadvantage);
        } else {
            console.error("Usage die roll requested but requesting element has no die path attribute.");
            ui.notifications.error(game.i18n.localize("bsh.errors.attributes.missing"));
        }
    } else {
        console.error(`Unable to locate an item with the id ${element.dataset.item}.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.items.notFound"));
    }
    return(false);
}


export async function handleWeaponRollEvent(event) {
    let element = event.currentTarget;

    event.preventDefault();
    
    if(element.dataset.item) {
        let weapon = getOwnedItemById(element.dataset.item);

        if(weapon) {
            if(weapon.actor) {

                if(!isThisActorMine(weapon.actor.id) && !game.user.isGM) {
                    console.error(`Cannot roll a die for an actor not owned.`);
                    ui.notifications.error(game.i18n.localize("bsh.errors.actors.notOwned"));
                    return(false);
                }
                
                let isWithDisadvantage = isTriswitchAtDisadvantage(weapon.actor.id);
                let isWithAdvantage = isTriswitchAtAdvantage(weapon.actor.id);
                if(event.shiftKey) {
                    isWithAdvantage = true;
                    isWithDisadvantage = false;
                } else if(event.ctrlKey) {
                    isWithAdvantage = false;
                    isWithDisadvantage = true;
                } 
                
                
                
                if(event.altKey) {
                    let attribute = (weapon.system.type !== "ranged" ? "strength" : "dexterity");
                    let rollType = "standard";
                    let title     = game.i18n.localize(`bsh.rolls.attacks.${attribute}.title`);

                    if(isWithAdvantage) {
                        rollType = "advantage";
                    } else if(isWithDisadvantage) {
                        rollType = "disadvantage";
                    }

                    showAttributeRollModal(weapon.actor, attribute, title, {rollType: rollType, isWeaponRoll: true, weaponId: weapon.id});
                } else {
                    // logAttributeTest(actor, element.dataset.attribute, isWithAdvantage, isWithDisadvantage);
                    logAttackRoll(weapon.actor.id, weapon.id, isWithAdvantage, isWithDisadvantage);
                }                
                
            } else {
                console.error(`Unable to make a weapon attack roll for weapon id '${weapon.id}' as it is not an owned item.`);
                ui.notifications.error(game.i18n.localize("bsh.errors.weapons.unowned"));
            }

        } else {
            console.error(`Unable to locate a weapon with an id of '${element.dataset.item}'.`);
            ui.notifications.error(game.i18n.localize("bsh.errors.weapons.notFound"));
        }
    } else {
        console.error("Weapon attack roll requested but requesting element does not have an item id attribute.");
        ui.notifications.error(game.i18n.localize("bsh.errors.attributes.missing"));
    }
    return(false);
}

/**
 * This function resets the usage die for an item that has one.
 */
export async function resetItemUsageDie(itemId) {
    let item = getOwnedItemById(itemId);

    if(item) {
        if(item.system.quantity > 0) {
            let data = {system: {usageDie: {current: item.system.usageDie.maximum}}};
            item.update(data, {diff: true});
        } else {
            console.warn(`Unable to reset the usage die for owned item id '${itemId}' as it has a quantity of zero.`);
            ui.notifications.error(game.i18n.localize("bsh.errors.items.unavailable"));
        }
    } else {
        console.error(`Unable to locate an owned item with the id '${itemId}'.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.items.notFound"));
    }
}

/**
 * Reduces the quantity setting on an item that has one. Won't take an item
 * quantity below zero.
 */
export async function decrementItemQuantity(itemId) {
    let item = getOwnedItemById(itemId);

    if(item) {
        if(item.system.quantity > 0) {
            let data = setObjectField("system.quantity", item.system.quantity - 1);
            item.update(data, {diff: true});
        } else {
            console.error(`Unable to reduce the quantity for owned item id '${itemId}'.`);
            ui.notifications.error(game.i18n.localize("bsh.errors.items.unavailable"));
        }
    } else {
        console.error(`Unable to locate an owned item with the id '${itemId}'.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.items.owned.notFound"));
    }
}

/**
 * Increases the quantity setting on an item that has one.
 */
export async function incrementItemQuantity(itemId) {
    let item = getOwnedItemById(itemId);

    if(item) {
        let data = setObjectField("system.quantity", item.system.quantity + 1);
        item.update(data, {diff: true});
    } else {
        console.error(`Unable to locate an owned item with the id '${itemId}'.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.items.owned.notFound"));
    }
}

/**
 * Increases the amount setting on a coin item. Negative amounts are allowed.
 */
export async function incrementCoinAmount(itemId) {
    let item = getOwnedItemById(itemId);

    if(item) {
        let data = setObjectField("system.amount", item.system.amount + 1);
        item.update(data, {diff: true});
    } else {
        console.error(`Unable to locate an owned item with the id '${itemId}'.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.items.owned.notFound"));
    }
}

/**
 * Decreases the amount setting on a coin item. Negative amounts are allowed.
 */
export async function decrementCoinAmount(itemId) {
    let item = getOwnedItemById(itemId);

    if(item) {
        let data = setObjectField("system.amount", item.system.amount - 1);
        item.update(data, {diff: true});
    } else {
        console.error(`Unable to locate an owned item with the id '${itemId}'.`);
        ui.notifications.error(game.i18n.localize("bsh.errors.items.owned.notFound"));
    }
}

/**
 * Creates the 'Basic coin' item in the world item list. If a coin with that
 * name already exists, the existing coin is returned and nothing is created.
 */
export async function createBasicCoin() {
    let coin = game.items.find((item) => item.type === "coin" && item.name === "Basic coin");

    if(coin) {
        return(coin);
    }

    coin = await Item.create({
        name:   "Basic coin",
        type:   "coin",
        system: {
            description: "The most basic and worthless type of coin",
            priority:    10,
            amount:      0
        }
    });

    return(coin);
}

const pendingCoinItemMigrations = [];

/**
 * Schedules the addition of a coin item to the character whose data is being
 * migrated. Data migration is synchronous and has no access to the actor, so
 * the item is attached once the game is ready (see below).
 */
export function scheduleCoinItemMigration(source, amount) {
    pendingCoinItemMigrations.push({source: source, amount: amount});
}

/**
 * Adds a 'Basic coin' item, carrying the given amount, to every character
 * whose data migration scheduled one. Only the GM performs the update.
 */
export async function processPendingCoinItemMigrations() {
    if(pendingCoinItemMigrations.length === 0) {
        return;
    }

    let pending = pendingCoinItemMigrations.splice(0, pendingCoinItemMigrations.length);

    if(!game.user.isGM) {
        return;
    }

    let coin = await createBasicCoin();

    if(!coin) {
        console.error("Unable to create the 'Basic coin' item.");
        return;
    }

    for(let entry of pending) {
        let actor = game.actors.find((a) => a.type === "character" && a.system?._source === entry.source);

        if(!actor) {
            console.warn("Unable to locate the character for a pending coin item migration.");
            continue;
        }

        let data = foundry.utils.deepClone(coin.toObject());
        delete data._id;
        data.system.amount = entry.amount;
        await actor.createEmbeddedDocuments("Item", [data]);
    }
}

Hooks.once("ready", processPendingCoinItemMigrations);

/**
 * A function that combines localization of a message with interpolation of
 * context specific details. The localized string can have place holders within
 * its content that consist of a name enclosed in a set of '%' characters. The
 * names in the localized string should be all upper case to make them stand out.
 * The function also accepts a context parameter that is expected to be a JS
 * object being used as a hash/dictionary. The values of this object will be
 * the value interpolated into the localized string though the names in the
 * context need not be all upper case.
 */
export function interpolate(key, context={}) {
    let text = game.i18n.localize(key);

    for(let name in context) {
        while(text.includes(`%${name.toUpperCase()}%`)) {
            text = text.replace(`%${name.toUpperCase()}%`, `${context[name]}`);
        }
    }

    return(text);
}

/**
 * Fetch a value from a JS object using a path. A path is a String containing
 * a dot-separated list of field names that must conform to the standard JS
 * attribute naming conventions (e.g. "one.two.three"). The field will be
 * sought starting with the object passed in. If the field specified or any
 * of its predecessors do not exist this function returns null.
 */
export function getObjectField(path, object) {
    let value = null;

    if(object) {
        let currentObject = object;
        let steps         = path.split(".");

        steps.forEach(function(field) {
            if(currentObject) {
                if(currentObject[field]) {
                    currentObject = currentObject[field];
                } else {
                    currentObject = null;
                }
            }
        });
        value = currentObject;
    }

    return(value);
}

/**
 * Event handler that pops up an information dialog when an info icon on the
 * interface is clicked on.
 */
export function onInfoIconClicked(event) {
    let icon    = event.currentTarget;
    let content = icon.dataset.content.trim();

    if(content === "") {
        content = game.i18n.localize("bsh.creatures.actions.info.noDescription")
    }
    content = `<div class="bsh-action-description">${content}<div><br>`;
    foundry.applications.api.DialogV2.prompt({classes: ["app", "window-app", "bsh-info-dialog"],
                     content: content,
                     ok:      {label: game.i18n.localize("bsh.creatures.actions.info.dismiss")},
                     window:  {title: game.i18n.localize("bsh.creatures.actions.info.title")}});
}

/**
 * A function to encapsulate integration with the Dice So Nice add on module.
 * Takes a Roll instance, evaluates it, shows the dice on screen (if available),
 * and returns a promise that yields the roll once resolved.
 */
export function rollEm(dice) {
    return(dice.evaluate().then((roll) => {
        if(game.dice3d) {
            game.dice3d.showForRoll(roll);
        }
        return(roll);
    }));
}

/**
 * This function constructs a JS object or hierarchy of objects built from
 * a path. A path is string containing a dot-separated list of field names
 * that must conform to standard JS attribute naming conventions
 * (e.g "one.two.three"). You can pass an existing object as an optional
 * third parameter but, if you don't, then an object will be created to
 * get the process started. The final field name in the path will be
 * assigned the specified value.
 */
export function setObjectField(path, value, object=null) {
    let rootObject    = (object ? object : {});
    let currentObject = rootObject;
    let steps         = path.split(".");

    for(var i = 0; i < steps.length; i++) {
        if(i !== steps.length - 1) {
            if(!currentObject[steps[i]]) {
                currentObject[steps[i]] = {};
            }
            currentObject = currentObject[steps[i]];
        } else {
            currentObject[steps[i]] = value;
        }
    }

    return(rootObject);
}

/**
 * Converts an input value into a 'key'. The process of conversion involves
 * trimming leading and trailing whitespace, replacing all other spaces with
 * udnerscores and converting all the text to lower case.
 */
export function stringToKey(text) {
    return(`${text}`.trim().replaceAll(/\s+/g, "_").toLowerCase());
}

/**
 * Capitalize and returns an input string.
 */
export function capitalize(text) {
    return(`${text.substring(0, 1).toUpperCase()}${text.substring(1)}`);
}

/**
 * Displays a dialog that allows for manual and finer level control over an
 * attribute test roll.
 */
export async function showAttributeRollModal(actor, attribute, title, options={}) {
    AttributeTestDialog.build(actor, attribute, options).then((dialog) => dialog.render({force: true}));
}


/**
 * Removes embedded items the actor sheet has no section for, so that they
 * cannot linger on the actor unseen. Origins are world-level definitions and
 * should never be embedded on an actor. Any further unlisted item type will
 * be added to this list as it is identified.
 */
export async function cleanseUnlistedActorItems(actor) {
    const unlistedTypes = ["origin"];

    if(!actor.isOwner) {
        return;
    }

    const itemIds = actor.items.filter((item) => unlistedTypes.includes(item.type)).map((item) => item.id);

    if(itemIds.length > 0) {
        console.log(`Removing ${itemIds.length} unlisted item(s) from actor '${actor.name}' (id: ${actor.id}).`);
        await actor.deleteEmbeddedDocuments("Item", itemIds);
    }
}