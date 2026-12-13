export default class CreatureActionSheet extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
    static DEFAULT_OPTIONS = {
        classes:  ["sheet", "bsh", "bsh-sheet", "bsh-creature-action"],
        form:     {closeOnSubmit: false,
                   submitOnChange: true},
        position: {width: 750, height: 375},
        tag:      "form",
        window:   {resizable: true}
    };

    static PARTS = {
        main: {template: "systems/black-sword-hack-mod/templates/sheets/creature-action-sheet.html"}
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);

        context.item          = this.item;
        context.data          = this.item;
        context.cssClass      = "sheet bsh bsh-sheet bsh-creature-action";
        context.configuration = CONFIG.configuration;

        return(context);
    }

    _onAttributeSelectionChange(event, html) {
        let field = html[0].querySelector('input[name="system.attributes"]');
        let selected = html[0].querySelectorAll(".bsh-attribute-selector:checked");

        if(selected.length > 0) {
            let names = [];

            selected.forEach((checkbox) => names.push(checkbox.value));
            field.value = names.join(",");
        } else {
            field.value = "none";
        }
    }
}
