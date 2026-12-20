# UI Settings

The main section of the UI-Configuration where different elements of the UI can bet turned on and off

## Main

![UI Settings](images/Configuration/UISettings/UISettings.png)

Under the Main Setting as you disable this main groups the submenus will be removed.  I.E If you remove the 'Track Details' you no longer can customize what is visible in the Track Details Subsection.

* Interactions - Disable User interactions for editing/creating tracks.
* Top Bar - Removes the entire Top Bar (For Owners/Admins the Configuration button will remain)
* Tool Bar - Removes the Tool Bar containing the Editing/Viewing Options
* SideBar - Removes the Side Bar containing the Track List and Track Types.  If you remove this by default the Track Details will be enabled.
* Context Bar - Removes all context bar (Revision History, Attribute Filtering/Graphing, Groups, Threshold Controls )
* Track Details - Removes the Track Details pages (Left side of the screen, the alternate view of the Type List/ Track List)/
* Media Controls - The playback controls for the video/image sequence
* Timeline - The bottom timeline visibility.

## Interactions

![Interactions](images/Configuration/UISettings/Interactions.png)

* UI Selecting/Deselecting - Disable the user from selecting/deselecting tracks.  This is useful if you are using Launch Actions or Action Shortcuts in the configuration to automatically select tracks.
* UI Editing Annotations - This will prevent the user from being able to enter edit mode and change the annotation.  They still have the capability to set/change Attributes, they just can't change/edit tracks using the standard methods or keyboard shortcuts.

## TopBar
![TopBar](images/Configuration/UISettings/TopBar.png)

Most of the options are pretty clear.  It turns off and on different buttons in the UI.  NOTE:  If you are the owner of the dataset or an Admin the configuration button will always appear even if turned off.  This is to ensure that you can change the configuration through the UI if you hide the option from standard users.

## ToolBar
![ToolBar](images/Configuration/UISettings/ToolBar.png)

The ToolBar is used for editing tracks and changing the visualization of tracks.  The Editing Types and Visible Types are multi-select which allows for customization of the types of annotations that can be edited/created and the visbility of specific types of annotations.  It may not be necessary for the annotator to know about line or polygon types so you can remove them from the menu if not needed.

The Editing Types are, in `UIEditingTypes` index order: bounding box, polygon, line, time, mask and segment (the [SAM2 point-click tool](Interactive-Segmentation.md)).

## SideBar
![SideBar](images/Configuration/UISettings/SideBar.png)

* Track Types - hide the Track type listing on the left side of the screen
* Confidence Threshold - Disable/Hide the confidence threshold to prevent annotators from changing the value
* Track List - Hide the entire track list
* Track Details - Hide the Track details (The alternative view of the left sidebar)
* Attribute Settings - Hide the Attribute settings to prevent users from adding/modifying attributes
* Adding Attributes - Prevent users from adding additional attributes to the Dataset
* Attribute User Review - When you have User attributes Attribute User review allows for a user to see all of the other user's attributes and review them.

## ContextBar
![ContextBar](images/Configuration/UISettings/ContextBar.png)

Hide or enable the additional contextual menus on the right side of the screen.

The Context Bar settings also control the **Custom UI** panel, which shows attribute button shortcuts and live attribute values. Enable **Custom UI Enabled** to show the panel, then configure title, width, help text, attribute group order, and **Attribute group spacing** (vertical pixels between attribute button groups; default: 4). Per-attribute display options (value position, sticky value, colors, and more) are configured in the attribute editor under the **Custom UI** tab. See **[Attributes — Custom UI](UI-Attributes.md#custom-ui)** for details.

## Track Details
![Track Details](images/Configuration/UISettings/TrackDetails.png)

Customize the interface of the track Details.  The details of Track/Detection Attributes are customized more in SideBar (Specifically enabling adding/editing and customization of Attributes)

## Playback Controls
![Playback Controls](images/Configuration/UISettings/PlaybackControls.png)

Customize the interface on the playback controls to hide interfaces not needed.

* **Frame Skip Buttons** — show or hide the skip back/forward buttons on either side of the previous/play/next controls (default: on). The ++shift+arrow-left++/++shift+arrow-right++ (or ++shift+d++/++shift+f++) keyboard shortcuts work regardless of this setting.

The number of frames skipped is a behavior setting rather than a UI setting, so it lives in the **General** configuration dialog as **Frame Skip Amount** (default: 5). It is stored as `general.frameSkipAmount` in the configuration. When the amount is 5, 10, 15, 30, 45 or 60 the buttons show a numbered rewind/fast-forward icon; other values use the plain icons, and the tooltip always shows the amount.

## Timeline
![Timeline](images/Configuration/UISettings/TimelineSettings.png)

* **Detections Timeline** — show or hide the Detections timeline view button.
* **Events Timeline** — show or hide the Events timeline view button.

### Legend / Key

These settings control the inline legend column rendered to the left of timeline charts. See [Swimlane Key](UI-AttributeSwimlanes.md#swimlane-key) for behavior across timeline types.

* **Legend Controls** — show or hide the key toggle button in the timeline control bar (default: on).
* **Legend Force Open** — always show the legend and prevent users from closing it (default: off).
* **Legend Hide Toggle** — hide the key toggle button while the legend may still be shown (default: off; often used with Force Open).
* **Key Min Width (px)** — minimum legend column width (default: 80).
* **Key Max Width (px)** — maximum legend column width (default: 150).

!!! note

    Legend settings were previously under Playback Controls. Saving Timeline settings in the UI migrates `UILegendControls`, `UILegendForceOpen`, and `UILegendHideToggle` from `UIControls` to `UITimeline` automatically.

