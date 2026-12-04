# AIUI Editor

Open an AIUI project in [AIUI Editor](https://open.rokid.com/aiui/editor) to edit source files, run a Page or Widget in the browser, debug on glasses, or download an AIX package.

## Open a project

Open the import menu at the top of **Explorer** and choose a project source.

![AIUI Editor import menu with Local Folder, Local .aix, and GitHub Subdirectory options](../image/editor.en-US/import-menu.png)

| Source | How to open it |
| --- | --- |
| **Local Folder** | Select the project root containing `app.json`. Grant access to the selected folder when the browser prompts you. |
| **Local .aix** | Select an existing `.aix` file. The editor extracts it and opens it in the workspace. |
| **GitHub Subdirectory** | Paste a public repository directory URL, such as the [cut-card sample](https://github.com/yodaos-project/AIUI/tree/v0.21.x/samples/cut-card), and click **Confirm Import**. GitHub sources open as read-only. |

After import, the project tree appears on the left. If GitHub import fails or you need to edit a repository’s source files, download the repository and open the project folder locally.

## Edit and preview in the browser

1. Open the file you want to edit in **Explorer**. Press Ctrl+S (Windows or Linux) or ⌘S (macOS) to save your changes. To write changes to the local folder, grant the browser write access to that folder.
2. In the toolbar, select the Page or Widget to run and set **Run Destination** to **Browser Preview**.
3. If the target takes parameters, open **Run Settings** and enter the values. For example, when running `pages/index/index` in cut-card, set the required `location` field to `北京`.

   ![Run Settings with the required location field set to Beijing](../image/editor.en-US/run-settings.png)

4. Click **Run** and check the UI in **Preview**. When the preview is ready, click **Enter** to open the interactive canvas. Use **Back**, **Tap**, **Swipe Up**, and **Swipe Down** in **Controls** to simulate glasses input. After editing and saving the source, click **Run** again to see the result.

   ![Interactive canvas with simulated glasses controls on the right](../image/editor.en-US/interactive-preview.png)

If the target is missing from the list, check that you opened the project root containing `app.json` and that the target path is declared there. If the project fails to run, open **Issues** at the bottom for diagnostics or **Logs** for runtime output.

## Run on glasses

Open the editor in desktop Chrome or Edge. Connect glasses that support AIX development over USB and enable USB debugging on the device.

1. Open **Run Destination** in the toolbar, select **Devices**, then click **Add USB Device**. Select your glasses in the browser and confirm the USB debugging authorization on the device.
2. Select the connected glasses under **Run Destination**, then select the Page or Widget to run. Enter any required parameters in **Run Settings**.
3. Click **Run**. The editor packages and installs the project, then sends a launch request. When you see **Launch request accepted**, check that the UI opens and test the interactions on the glasses.

To install the project by itself, select **Install Project** in the **Run Destination** menu. If the device does not appear, check the USB connection and debugging authorization on the device.

## Package and download an AIX file

Click **Pack** in the toolbar, review the settings, then click **Start Packaging**. When **Packaging Complete** appears, click the filename in the results to download the `.aix` file.

![AIX download link in the Packaging Complete dialog](../image/editor.en-US/aix-download.png)

When you are ready to publish, follow the [review and publishing guide](../0-guide/bundle/publish.en-US.md) in AIUI Studio.
