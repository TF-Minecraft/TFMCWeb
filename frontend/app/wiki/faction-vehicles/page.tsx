import Link from "next/link";
import { CommandTable, DataTable, SeeAlso, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import { factionVehicleCommands } from "../data/faction-vehicles";

const link = "text-[var(--tfmc-accent)] underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const code = "text-[var(--tfmc-accent)]";
const subheading = "mt-6 text-sm font-semibold uppercase tracking-wide text-[var(--tfmc-mist)]";

export default function FactionVehiclesPage() {
  return (
    <WikiPage
      lastModified="2026-12-31"
      title="Faction & Guild Vehicles"
      intro="A faction can take vehicles into its own fleet and use them in battle. A faction or guild can also pay the upkeep of a member's vehicle."
    >
      <WikiSectionHeading id="ownership-and-upkeep">Who owns it and who pays</WikiSectionHeading>
      <DataTable
        columns={[
          { header: "Kind" },
          { header: "Owner" },
          { header: "Daily upkeep comes from" },
          {
            header: (
              <>
                In{" "}
                <Link href="/wiki/war#in-battle" className={link}>
                  campaign battles
                </Link>
              </>
            ),
          },
        ]}
        rows={[
          [
            "Personal",
            "You",
            <>
              Your{" "}
              <Link key="bank" href="/wiki/economy#accounts" className={link}>
                personal bank
              </Link>
            </>,
            "No. You can ride civilian vehicles until the battle starts",
          ],
          ["Berthed", "Faction leader", "Main guild bank", "Yes, if its installation is committed to the battle"],
          ["Faction pool", "Faction leader", "Main guild bank", "Yes"],
          ["Upkeep-only", "Faction or guild leader", "The faction's main guild bank, or the guild's own bank", "No"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Berthed and pool vehicles are{" "}
        <Link href="#faction-vehicles" className={link}>
          faction vehicles
        </Link>
        . The main guild is the{" "}
        <Link href="/wiki/guilds#guilds" className={link}>
          guild
        </Link>{" "}
        run by the faction leader.
      </p>
      <p className={`mt-3 ${body}`}>
        How many personal vehicles you can own, what they cost a day and what happens when nobody pays is under{" "}
        <Link href="/wiki/vehicles#limits" className={link}>
          Personal limits and upkeep
        </Link>
        .
      </p>

      <WikiSectionHeading id="faction-vehicles">Berthing and the faction pool</WikiSectionHeading>
      <p className={body}>
        A faction vehicle is either berthed or in the faction pool. Berthed means parked at one of the faction&apos;s{" "}
        <Link href="/wiki/guilds#installations" className={link}>
          installations
        </Link>
        , where it uses that installation&apos;s slots. The pool isn&apos;t tied to a place.
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Place" }, { header: "Takes" }]}
        rows={[
          ["Port", "Ships"],
          ["Airport", "Planes and airships"],
          ["Fort", "Fixed guns and land vehicles"],
          ["Train station", "Fixed guns"],
          ["Faction pool", "Trains and Field Artillery only"],
        ]}
      />
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>
          The owner sets the vehicle&apos;s whitelist first. It{" "}
          <Link href="#boarding" className={link}>
            can&apos;t be changed afterwards
          </Link>
          .
        </li>
        <li>
          The faction leader runs <code className={code}>/faction vehicle transfer &lt;installation id|pool&gt;</code>.
        </li>
        <li>
          The leader right-clicks the vehicle within 60 seconds. To berth it, the vehicle must be within 80 blocks of
          the installation.
        </li>
        <li>
          The leader&apos;s own vehicle moves at once. Another player&apos;s vehicle moves when its owner runs{" "}
          <code className={code}>/faction accept</code> within 60 seconds. That owner must be online and within 20
          blocks.
        </li>
      </ol>
      <p className={`mt-3 ${body}`}>
        The{" "}
        <Link href="/wiki/guilds#installations" className={link}>
          installations table
        </Link>{" "}
        lists how many slots each installation has. A vehicle uses 1 slot, except the Cruiser, Bomber and Gyrobomber,
        which use 2, and the Behemoth, which uses 4. Each Field Artillery in the pool needs a Field Artillery{" "}
        <Link href="/wiki/war#regiments" className={link}>
          regiment
        </Link>{" "}
        slot, and factions start with none.
      </p>
      <p className={`mt-3 ${body}`}>
        During a{" "}
        <Link href="/wiki/war#buildup" className={link}>
          war buildup
        </Link>
        , nothing can be berthed or added to the pool. A vehicle also can&apos;t be berthed or taken out at an
        installation that is under a battle or raid embargo.
      </p>

      <WikiSectionHeading id="boarding">Who can board</WikiSectionHeading>
      <p className={body}>
        The faction leader becomes the owner, and nobody can claim the vehicle. Its{" "}
        <Link href="/wiki/vehicles#ownership" className={link}>
          whitelist
        </Link>{" "}
        stays on or off as it was, but the list is emptied and the groups are switched off. Only the Faction switch is
        always on.
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>If the whitelist was on, faction members can board.</li>
        <li>If it was off, anyone can board. Passenger seats still need a ticket if Tickets were on.</li>
      </ul>
      <p className={`mt-3 ${body}`}>
        In Ownership Settings, the leader can only switch Allies and Vassals on or off. The whitelist, the list and
        Tickets are locked, so decide on the whitelist before the transfer.
      </p>
      <p className={`mt-3 ${body}`}>
        To find vehicles, anyone can run <code className={code}>/faction findvehicles personal</code>. Only the leader
        can run it with <code className={code}>pool</code> or an installation id instead of{" "}
        <code className={code}>personal</code>.
      </p>

      <WikiSectionHeading id="taking-out">Take a vehicle out</WikiSectionHeading>
      <ul className={`list-disc space-y-2 pl-5 ${body}`}>
        <li>
          To make a faction vehicle personal again, the leader runs <code className={code}>/faction vehicle take</code>,
          then right-clicks it.
        </li>
        <li>
          To give it to another player, the leader runs{" "}
          <code className={code}>/faction vehicle give &lt;player&gt;</code>, then right-clicks it. That player must be
          online and accept with <code className={code}>/faction accept</code>.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Either way, the new owner needs room under their{" "}
        <Link href="/wiki/vehicles#limits" className={link}>
          personal limits
        </Link>
        . Neither command works during a{" "}
        <Link href="/wiki/war#in-battle" className={link}>
          campaign battle
        </Link>
        .
      </p>

      <WikiSectionHeading id="upkeep-only">Upkeep-only vehicles</WikiSectionHeading>
      <p className={body}>
        A faction or guild can pay the daily upkeep of a vehicle that one of its members owns. That makes it an
        upkeep-only vehicle. From then on it is the leader&apos;s to manage. The old owner can&apos;t take it back,
        nobody can claim it and it can&apos;t be used in battles.
      </p>
      <p className={`mt-3 ${body}`}>
        The commands below are for factions. For a guild, use the same ones with{" "}
        <code className={code}>/guild vehicle</code> in place of <code className={code}>/faction vehicle</code>.
      </p>

      <h3 className={subheading}>Moving a vehicle in</h3>
      <p className={`mt-2 ${body}`}>
        The vehicle must be personal, so not berthed, in the pool or already upkeep-only. Either side can start:
      </p>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          The leader runs <code className={code}>/faction vehicle transfer upkeep</code>, then right-clicks the vehicle.
          If it belongs to another member, that owner must be online and within 20 blocks. They get Approve and Deny
          buttons in chat, valid for 10 minutes.
        </li>
        <li>
          The owner runs <code className={code}>/faction vehicle upkeep request</code>, then right-clicks their own
          vehicle. The leader gets Approve and Deny buttons, or answers with{" "}
          <code className={code}>/faction vehicle upkeep approve &lt;id&gt;</code> or{" "}
          <code className={code}>/faction vehicle upkeep deny &lt;id&gt;</code>. A request with no answer lapses after
          10 minutes.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        A faction can hold 3 upkeep-only vehicles for each member of its realm (the faction and all its subjects), and a
        guild 3 for each of its members. Leaders count as members. If members leave and the limit drops, the vehicles
        already in stay.
      </p>

      <h3 className={subheading}>Once it is in</h3>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          The whitelist stays on or off as it was. The list is emptied and the groups are switched off, except on a
          leader&apos;s own vehicle, which keeps both.
        </li>
        <li>The leader can use all the Ownership Settings except Remove Ownership.</li>
        <li>
          <code className={code}>/faction vehicle upkeep</code> lists the upkeep-only vehicles with their upkeep, any
          that are unpaid, the room left and the requests waiting.
        </li>
        <li>
          If the bank can&apos;t pay, the vehicle goes{" "}
          <Link href="/wiki/vehicles#limits" className={link}>
            unpaid
          </Link>{" "}
          like any other and the leader is told.
        </li>
        <li>No upkeep is charged while the realm or guild is waiting for a new leader.</li>
      </ul>

      <h3 className={subheading}>Moving it on</h3>
      <p className={`mt-2 ${body}`}>
        To hand one to a member, the leader runs{" "}
        <code className={code}>/faction vehicle upkeep give &lt;member&gt;</code>, then right-clicks it. The member
        accepts with <code className={code}>/faction accept</code>, for a guild vehicle too. It becomes their personal
        vehicle, so they need room under their personal limits.
      </p>
      <p className={`mt-3 ${body}`}>
        To fight with one, the faction leader{" "}
        <Link href="#faction-vehicles" className={link}>
          berths it or moves it to the pool
        </Link>{" "}
        with <code className={code}>/faction vehicle transfer</code>. Nothing has to be taken out first. A guild leader
        has to ask the faction leader for this. <code className={code}>/faction vehicle take</code> doesn&apos;t work on
        upkeep-only vehicles.
      </p>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={factionVehicleCommands.commands} />

      <SeeAlso hrefs={["/wiki/vehicles", "/wiki/factions", "/wiki/guilds", "/wiki/war"]} />
    </WikiPage>
  );
}
