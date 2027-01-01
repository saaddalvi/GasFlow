"use client";

import { partyListSchema, PARTY_TYPE_NAMES, type Party, type PartyType } from "@gasflow/shared";
import { buttonStyles } from "@/components/button-styles";
import { SearchPicker } from "@/components/search-picker";
import { listedDetail, partyDetail, type PartyDetails } from "@/lib/party-detail";
import { NEW_BILL_PATH } from "@/lib/routes";

/**
 * The party on a bill, as much of one as the picker shows. A saved bill gives no
 * details of its party.
 */
export type ChosenParty = Pick<Party, "id" | "name"> & PartyDetails;

/**
 * A box to search a company's active parties of one type by name and choose one, or
 * to add one. Give it a key of its type, so that it starts afresh for another.
 */
export function PartyPicker({
  companyId,
  type,
  chosen,
  onChoose,
  onNew,
}: {
  /** The company of the page, whose parties are offered. */
  companyId: string;
  type: PartyType;
  chosen: ChosenParty | null;
  onChoose: (party: ChosenParty | null) => void;
  /** Called with what has been typed, to begin the new party's name. */
  onNew: (typed: string) => void;
}) {
  return (
    <SearchPicker
      label={PARTY_TYPE_NAMES[type]}
      noun={type}
      chosen={chosen}
      onChoose={(party: Party | null) => onChoose(party)}
      address={(search) =>
        `${NEW_BILL_PATH}/parties?${new URLSearchParams({ companyId, type, search }).toString()}`
      }
      schema={partyListSchema}
      read={({ parties, total }) => ({ options: parties, total })}
      detail={listedDetail}
      chosenNote={chosen && partyDetail(chosen)}
      otherwise="or add one with + New"
    >
      {(typed, close) => (
        <button
          type="button"
          onClick={() => {
            close();
            onNew(typed);
          }}
          className={`${buttonStyles.secondary} shrink-0`}
        >
          + New<span className="sr-only"> {type}</span>
        </button>
      )}
    </SearchPicker>
  );
}
