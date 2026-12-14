export default class SpellSheet extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
    /** @override */
    get title() {
        return(this.document.name || this.document.id);
    }

    static DEFAULT_OPTIONS = {
        classes:  ["app", "window-app", "sheet", "bsh", "bsh-sheet", "bsh-spell"],
        form:     {closeOnSubmit: false,
                   submitOnChange: true},
        position: {width: 500, height: 600},
        tag:      "form",
        window:   {resizable: true}
    };

    static PARTS = {
        main: {template: "systems/black-sword-hack-mod/templates/sheets/spell-sheet.html"}
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);

        context.item          = this.item;
        context.data          = this.item;
        context.cssClass      = "sheet bsh bsh-sheet bsh-spell";
        context.configuration = CONFIG.configuration;
        context.disabled      = (this.item.system.state === "unavailable");

        return(context);
    }
}
